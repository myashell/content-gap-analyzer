from __future__ import annotations

from app.models import GardenBedLayout, GardenFlower, ThemeBed
from app.services.chroma_store import ChromaStore

FLOWER_PALETTE = [
    {"petal": "#e85d9b", "center": "#ffd95a", "leaf": "#3d9a5c"},
    {"petal": "#f4a24c", "center": "#ffe566", "leaf": "#3d9a5c"},
    {"petal": "#e76f51", "center": "#ffd95a", "leaf": "#2d6a4f"},
    {"petal": "#6b9df6", "center": "#ffe566", "leaf": "#3d9a5c"},
    {"petal": "#c77dff", "center": "#ffd95a", "leaf": "#3d9a5c"},
    {"petal": "#f8f9fa", "center": "#ffd95a", "leaf": "#2d6a4f"},
    {"petal": "#ff6b9d", "center": "#fff3b0", "leaf": "#40916c"},
    {"petal": "#52b788", "center": "#ffd95a", "leaf": "#1b4332"},
]


def _color_for_category(category: str, color_index: dict[str, int]) -> dict[str, str]:
    if category not in color_index:
        color_index[category] = len(color_index)
    palette = FLOWER_PALETTE[color_index[category] % len(FLOWER_PALETTE)]
    return palette


def build_garden_layout(
    store: ChromaStore,
    theme_beds: list[ThemeBed],
) -> list[GardenBedLayout]:
    posts_by_category: dict[str, list] = {}
    for post in store.posts:
        posts_by_category.setdefault(post.category, []).append(post)

    color_index: dict[str, int] = {}
    layouts: list[GardenBedLayout] = []

    for bed in theme_beds:
        colors = _color_for_category(bed.name, color_index)
        category_posts = posts_by_category.get(bed.name, [])
        flowers = [
            GardenFlower(
                id=post.id,
                text_preview=post.text[:100].replace("\n", " "),
                category=post.category,
            )
            for post in category_posts
        ]

        layouts.append(
            GardenBedLayout(
                name=bed.name,
                state=bed.state,
                source=bed.source,
                post_count=bed.post_count,
                alignment_score=bed.alignment_score,
                explanation=bed.explanation,
                color_petal=colors["petal"],
                color_center=colors["center"],
                color_leaf=colors["leaf"],
                flowers=flowers,
            )
        )

    return layouts
