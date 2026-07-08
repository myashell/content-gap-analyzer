from __future__ import annotations

import json
import logging

from app.services.cursor_llm import complete_prompt, parse_json_response
from app.services.narrative_fallback import generate_narrative_fallback

logger = logging.getLogger(__name__)


def _build_prompt(gap_data: dict) -> str:
    context = gap_data["context"]
    return f"""You are the narrative engine for Content Gap Analyzer, a tool helping creators align their content with their personal brand.

Analyze the structured gap data below and return ONLY valid JSON (no markdown fences) matching this schema:
{{
  "summary": "2-3 sentence human overview",
  "aligned_areas": [{{"theme": "...", "explanation": "..."}}],
  "content_gaps": [{{"theme": "...", "explanation": "..."}}],
  "overgrown_themes": [{{"theme": "...", "explanation": "..."}}],
  "underdeveloped_themes": [{{"theme": "...", "explanation": "..."}}],
  "recommendations": ["3-5 specific, encouraging content ideas"],
  "repositioning": {{
    "triggered": true/false,
    "message": "optional alert message",
    "alternatives": ["1-2 alternative positioning directions"]
  }}
}}

Tone: encouraging, human, insightful — not generic. Reference their actual themes and patterns.

User inputs:
- Intended themes: {context["intended_themes"]}
- Current topics (self-reported): {context["current_topics"]}
- Natural tendencies: {context["natural_tendencies"]}
- Total posts analyzed: {context["total_posts"]}

LLM-judged post categories (primary source for gap analysis):
{json.dumps(context.get("tagged_posts", []), indent=2)}

Category counts by intended theme: {json.dumps(context.get("tag_counts", {}), indent=2)}
Other categories detected: {json.dumps(context.get("other_tag_counts", {}), indent=2)}

CLIP vector clusters (supplementary visual similarity groups):
{json.dumps(context.get("cluster_summaries", []), indent=2)}

Pre-computed alignment score: {gap_data["alignment_score"]} ({gap_data["alignment_label"]})

Pre-computed garden states:
{json.dumps([t.model_dump() if hasattr(t, "model_dump") else t for t in gap_data["themes"]], indent=2)}

Enhance explanations and recommendations based on this data. Prioritize LLM-judged categories over vector clusters. Keep top 3 items per section. Recommendations should be actionable post ideas that close specific gaps.
"""


def generate_narrative(gap_data: dict) -> tuple[dict, str]:
    """Return narrative JSON and source label (`cursor` or `fallback`)."""
    prompt = _build_prompt(gap_data)
    raw_response = complete_prompt(prompt, timeout=150.0)

    if raw_response:
        try:
            return parse_json_response(raw_response), "cursor"
        except json.JSONDecodeError:
            logger.warning("Cursor returned non-JSON narrative response")

    logger.warning("Using fallback narrative")
    return generate_narrative_fallback(gap_data), "fallback"


def merge_results(gap_data: dict, narrative: dict, narrative_source: str = "cursor"):
    from app.models import AnalysisResult, GapSectionItem, RepositioningAlert, ThemeBed

    def merge_section(key: str, fallback: list) -> list[GapSectionItem]:
        items = narrative.get(key) or []
        if not items:
            return fallback
        return [GapSectionItem(**item) for item in items[:3]]

    themes: list[ThemeBed] = gap_data["themes"]
    repositioning_raw = narrative.get("repositioning") or gap_data["repositioning"]
    if hasattr(repositioning_raw, "model_dump"):
        repositioning_raw = repositioning_raw.model_dump()

    summary = narrative.get("summary") or _default_summary(gap_data)
    if narrative_source == "fallback":
        summary += " (Insights generated from vector analysis while Cursor AI was unavailable.)"

    return AnalysisResult(
        alignment_score=gap_data["alignment_score"],
        alignment_label=gap_data["alignment_label"],
        themes=themes,
        garden=gap_data.get("garden", []),
        clusters=gap_data["clusters"],
        aligned_areas=merge_section("aligned_areas", gap_data["aligned_areas"]),
        content_gaps=merge_section("content_gaps", gap_data["content_gaps"]),
        overgrown_themes=merge_section("overgrown_themes", gap_data["overgrown_themes"]),
        underdeveloped_themes=merge_section(
            "underdeveloped_themes", gap_data["underdeveloped_themes"]
        ),
        recommendations=(narrative.get("recommendations") or [])[:5],
        repositioning=RepositioningAlert(**repositioning_raw),
        summary=summary,
    )


def _default_summary(gap_data: dict) -> str:
    return (
        f"Your content shows {gap_data['alignment_label'].lower()} with your stated positioning. "
        f"Alignment score: {gap_data['alignment_score']:.0%}."
    )
