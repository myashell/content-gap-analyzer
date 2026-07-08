from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from typing import Literal

from app.services.clustering import cosine_similarity
from app.services.cursor_llm import complete_prompt, parse_json_response
from app.services.embeddings import embed_text

logger = logging.getLogger(__name__)

TagSource = Literal["intended", "other"]


@dataclass
class PostClassification:
    category: str
    source: TagSource
    confidence: float
    reasoning: str


def _build_batch_prompt(posts: list[str], intended_themes: list[str]) -> str:
    numbered_posts = [{"index": i, "text": text[:1200]} for i, text in enumerate(posts)]
    return f"""You are a content categorization judge for a personal branding tool.

Classify each LinkedIn post into exactly one category.

Intended positioning themes (prefer these when the post clearly fits):
{json.dumps(intended_themes, indent=2)}

Rules:
1. If the post primarily communicates one intended theme, set source="intended" and category to that exact theme string.
2. If the post does not clearly fit any intended theme, set source="other" and category to a short custom label (2-5 words).
3. Be precise — team culture posts are NOT founder mental health unless they explicitly discuss wellbeing, burnout, or personal sustainability.
4. Hiring/recruiting posts are usually "other" unless they directly teach a growth/PLG lesson.

Posts to classify:
{json.dumps(numbered_posts, indent=2)}

Return ONLY valid JSON (no markdown fences):
{{
  "classifications": [
    {{
      "index": 0,
      "category": "exact theme or custom label",
      "source": "intended",
      "confidence": 0.85,
      "reasoning": "one sentence"
    }}
  ]
}}
"""


def _embedding_fallback(text: str, intended_themes: list[str]) -> PostClassification:
    post_emb = embed_text(text)
    best_theme = intended_themes[0]
    best_sim = -1.0
    for theme in intended_themes:
        sim = cosine_similarity(post_emb, embed_text(theme))
        if sim > best_sim:
            best_sim = sim
            best_theme = theme

    if best_sim >= 0.28:
        return PostClassification(
            category=best_theme,
            source="intended",
            confidence=round(best_sim, 3),
            reasoning="Classified by text embedding similarity (LLM unavailable).",
        )

    return PostClassification(
        category="General content",
        source="other",
        confidence=0.3,
        reasoning="No strong theme match found (LLM unavailable).",
    )


def _normalize_classification(
    raw: dict,
    intended_themes: list[str],
) -> PostClassification:
    category = str(raw.get("category", "")).strip()
    source = str(raw.get("source", "other")).strip().lower()
    confidence = float(raw.get("confidence", 0.5))
    reasoning = str(raw.get("reasoning", "Classified by AI.")).strip()

    theme_set = set(intended_themes)
    if source == "intended" and category in theme_set:
        return PostClassification(category, "intended", confidence, reasoning)

    if category in theme_set:
        return PostClassification(category, "intended", confidence, reasoning)

    if not category:
        category = "General content"

    return PostClassification(category, "other", confidence, reasoning)


def classify_posts_batch(
    posts: list[str],
    intended_themes: list[str],
) -> list[PostClassification]:
    if not posts:
        return []

    if not intended_themes:
        return [
            PostClassification("Uncategorized", "other", 0.0, "No intended themes provided.")
            for _ in posts
        ]

    prompt = _build_batch_prompt(posts, intended_themes)
    raw_response = complete_prompt(prompt, timeout=150.0)

    if raw_response:
        try:
            parsed = parse_json_response(raw_response)
            items = parsed.get("classifications", []) if isinstance(parsed, dict) else parsed
            by_index = {int(item["index"]): item for item in items if "index" in item}

            results: list[PostClassification] = []
            for idx, text in enumerate(posts):
                if idx in by_index:
                    results.append(_normalize_classification(by_index[idx], intended_themes))
                else:
                    results.append(_embedding_fallback(text, intended_themes))
            return results
        except (json.JSONDecodeError, KeyError, TypeError, ValueError) as exc:
            logger.warning("Failed to parse LLM classification response: %s", exc)

    logger.warning("LLM classification unavailable; using embedding fallback")
    return [_embedding_fallback(text, intended_themes) for text in posts]


def classify_post(text: str, intended_themes: list[str]) -> PostClassification:
    return classify_posts_batch([text], intended_themes)[0]
