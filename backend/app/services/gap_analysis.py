from __future__ import annotations

from collections import Counter

import numpy as np

from app.models import ClusterInfo, GapSectionItem, GardenBedLayout, RepositioningAlert, ThemeBed
from app.services.chroma_store import ChromaStore
from app.services.clustering import label_cluster
from app.services.garden_layout import build_garden_layout


def _alignment_label(score: float) -> str:
    if score >= 0.75:
        return "Strong alignment"
    if score >= 0.5:
        return "Moderate alignment"
    if score >= 0.3:
        return "Needs focus"
    return "Significant gap"


def _expected_share(num_intended: int) -> float:
    return 1.0 / num_intended if num_intended else 0.0


def _theme_alignment_score(count: int, total: int, expected_share: float) -> float:
    if total == 0 or expected_share == 0:
        return 0.0
    actual_share = count / total
    return min(actual_share / expected_share, 1.0)


def _intended_garden_state(count: int, total: int, expected_share: float) -> str:
    if count == 0:
        return "empty"
    actual_share = count / total if total else 0.0
    if actual_share >= expected_share * 0.75:
        return "thriving"
    return "seedling"


def _other_garden_state(count: int, total: int) -> str:
    share = count / total if total else 0.0
    if share >= 0.35:
        return "weed"
    if share >= 0.1:
        return "thriving"
    return "seedling"


def analyze_gaps(
    store: ChromaStore,
    intended_themes: list[str],
    cluster_labels: np.ndarray,
    centroids: np.ndarray,
    current_topics: str,
    natural_tendencies: str,
) -> dict:
    posts = store.posts
    total_posts = len(posts)
    expected_share = _expected_share(len(intended_themes))

    tag_counts: Counter[str] = Counter()
    other_counts: Counter[str] = Counter()

    for post in posts:
        if post.category_source == "other":
            other_counts[post.category] += 1
        else:
            tag_counts[post.category] += 1

    cluster_counts: Counter[int] = Counter()
    cluster_texts: dict[int, list[str]] = {}
    for post in posts:
        cid = post.cluster_id or 0
        cluster_counts[cid] += 1
        cluster_texts.setdefault(cid, []).append(post.text)

    cluster_infos: list[ClusterInfo] = []
    for cid in sorted(cluster_counts.keys()):
        cluster_posts = [p for p in posts if (p.cluster_id or 0) == cid]
        dominant_tag = Counter(p.category for p in cluster_posts).most_common(1)
        matched = dominant_tag[0][0] if dominant_tag else None
        cluster_infos.append(
            ClusterInfo(
                id=cid,
                label=label_cluster(cluster_texts.get(cid, [])),
                post_count=cluster_counts[cid],
                matched_intended_theme=matched if matched in intended_themes else None,
                similarity=None,
            )
        )

    theme_beds: list[ThemeBed] = []
    alignment_scores: list[float] = []

    for theme in intended_themes:
        count = tag_counts.get(theme, 0)
        alignment = _theme_alignment_score(count, total_posts, expected_share)
        alignment_scores.append(alignment)
        state = _intended_garden_state(count, total_posts, expected_share)

        # Overrepresented if either absolute share (>45%) or relative share
        # (>1.5× fair share) is exceeded — matching the documented OR rule.
        share = count / total_posts if total_posts else 0.0
        if count > 0 and (share > 0.45 or share > expected_share * 1.5):
            state = "weed"

        theme_beds.append(
            ThemeBed(
                name=theme,
                state=state,  # type: ignore[arg-type]
                explanation=_bed_explanation(theme, state, count, total_posts, tagged=True),
                post_count=count,
                alignment_score=round(alignment, 3),
                source="intended",
            )
        )

    for other_theme, count in sorted(other_counts.items(), key=lambda x: -x[1]):
        share = count / total_posts if total_posts else 0.0
        state = _other_garden_state(count, total_posts)
        theme_beds.append(
            ThemeBed(
                name=other_theme,
                state=state,  # type: ignore[arg-type]
                explanation=(
                    f"AI classified {count} post(s) as '{other_theme}' ({share:.0%} of content) — "
                    "outside your stated positioning themes."
                ),
                post_count=count,
                source="discovered",
            )
        )

    overall_alignment = sum(alignment_scores) / len(alignment_scores) if alignment_scores else 0.0

    aligned = [b for b in theme_beds if b.state == "thriving" and b.source == "intended"]
    gaps = [b for b in theme_beds if b.state in ("empty", "seedling") and b.source == "intended"]
    overgrown = [b for b in theme_beds if b.state == "weed"]
    underdeveloped = [b for b in theme_beds if b.state == "seedling" and b.source == "intended"]

    repositioning = RepositioningAlert(
        triggered=overall_alignment < 0.35,
        message=(
            "Your classified content suggests your positioning may need refinement."
            if overall_alignment < 0.35
            else None
        ),
        alternatives=_suggest_alternatives(other_counts, intended_themes),
    )

    tagged_posts = [
        {
            "category": p.category,
            "category_source": p.category_source,
            "text": p.text[:120],
            "cluster_id": p.cluster_id,
        }
        for p in posts
    ]

    garden_layout = build_garden_layout(store, theme_beds)

    return {
        "alignment_score": round(overall_alignment, 3),
        "alignment_label": _alignment_label(overall_alignment),
        "themes": theme_beds,
        "garden": garden_layout,
        "clusters": cluster_infos,
        "aligned_areas": [_to_gap_item(b) for b in aligned[:3]],
        "content_gaps": [_to_gap_item(b) for b in gaps[:3]],
        "overgrown_themes": [_to_gap_item(b) for b in overgrown[:3]],
        "underdeveloped_themes": [_to_gap_item(b) for b in underdeveloped[:3]],
        "repositioning": repositioning,
        "context": {
            "intended_themes": intended_themes,
            "current_topics": current_topics,
            "natural_tendencies": natural_tendencies,
            "total_posts": total_posts,
            "tagged_posts": tagged_posts,
            "tag_counts": dict(tag_counts),
            "other_tag_counts": dict(other_counts),
            "cluster_summaries": [
                {
                    "id": c.id,
                    "label": c.label,
                    "posts": c.post_count,
                    "dominant_manual_tag": c.matched_intended_theme,
                }
                for c in cluster_infos
            ],
        },
    }


def _bed_explanation(
    theme: str, state: str, count: int, total: int, tagged: bool = False
) -> str:
    share = f"{count}/{total} posts" if total else "no posts"
    prefix = "AI classified" if tagged else "We found"
    if state == "thriving":
        return f"{prefix} '{theme}' in {share} — well represented in your content mix."
    if state == "seedling":
        return f"{prefix} '{theme}' in only {share} — present but underrepresented vs. your goals."
    if state == "empty":
        return f"'{theme}' is in your positioning but no posts were classified here."
    return f"'{theme}' is overrepresented in your tagged content ({share}) relative to your goals."


def _to_gap_item(bed: ThemeBed) -> GapSectionItem:
    return GapSectionItem(theme=bed.name, explanation=bed.explanation)


def _suggest_alternatives(other_counts: Counter[str], intended: list[str]) -> list[str]:
    alts: list[str] = []
    for theme, count in other_counts.most_common(2):
        alts.append(
            f"Consider whether '{theme}' ({count} tagged posts) should become an official positioning theme."
        )
    if not alts and intended:
        alts.append(f"Your stated themes ({', '.join(intended[:2])}) may need sharper boundaries.")
    return alts[:2]
