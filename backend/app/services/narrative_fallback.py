from __future__ import annotations

import logging

from app.models import GapSectionItem

logger = logging.getLogger(__name__)


def _section_items(items: list) -> list[dict]:
    out: list[dict] = []
    for item in items[:3]:
        if isinstance(item, GapSectionItem):
            out.append(item.model_dump())
        elif hasattr(item, "model_dump"):
            out.append(item.model_dump())
        else:
            out.append({"theme": item["theme"], "explanation": item["explanation"]})
    return out


def _repositioning_dict(gap_data: dict) -> dict:
    repo = gap_data["repositioning"]
    if hasattr(repo, "model_dump"):
        return repo.model_dump()
    return repo


def _build_recommendations(gap_data: dict) -> list[str]:
    recs: list[str] = []

    for gap in gap_data.get("content_gaps", [])[:2]:
        theme = gap.theme if hasattr(gap, "theme") else gap["theme"]
        recs.append(
            f"Publish a LinkedIn post that clearly reinforces '{theme}' — make your positioning unmistakable."
        )

    for under in gap_data.get("underdeveloped_themes", [])[:2]:
        theme = under.theme if hasattr(under, "theme") else under["theme"]
        recs.append(
            f"Turn '{theme}' into a short story post: one insight, one example, one takeaway."
        )

    for over in gap_data.get("overgrown_themes", [])[:1]:
        theme = over.theme if hasattr(over, "theme") else over["theme"]
        recs.append(
            f"Rebalance '{theme}' by pairing it with one of your intended themes in your next post."
        )

    natural = gap_data["context"].get("natural_tendencies", "")
    if natural:
        recs.append(
            f"Lean into what feels natural — {natural[:120].rstrip('.')} — while steering back toward your stated themes."
        )

    if len(recs) < 3:
        recs.append(
            "Run a 2-week content experiment: each week, intentionally post about one underdeveloped theme."
        )

    return recs[:5]


def generate_narrative_fallback(gap_data: dict) -> dict:
    context = gap_data["context"]
    intended = ", ".join(context["intended_themes"])
    score_pct = f"{gap_data['alignment_score']:.0%}"

    summary = (
        f"We analyzed {context['total_posts']} LinkedIn posts against your positioning themes "
        f"({intended}). Your content shows {gap_data['alignment_label'].lower()} "
        f"with an alignment score of {score_pct}. "
        "The garden below highlights where your output matches your intentions and where gaps remain."
    )

    return {
        "summary": summary,
        "aligned_areas": _section_items(gap_data.get("aligned_areas", [])),
        "content_gaps": _section_items(gap_data.get("content_gaps", [])),
        "overgrown_themes": _section_items(gap_data.get("overgrown_themes", [])),
        "underdeveloped_themes": _section_items(gap_data.get("underdeveloped_themes", [])),
        "recommendations": _build_recommendations(gap_data),
        "repositioning": _repositioning_dict(gap_data),
    }
