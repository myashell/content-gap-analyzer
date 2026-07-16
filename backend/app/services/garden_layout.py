from __future__ import annotations

from app.models import GardenBedLayout, GardenFlower, ThemeBed
from app.services.chroma_store import ChromaStore

FLOWER_PALETTE = [
    {"petal": "#ff5c9a", "center": "#ffd93d", "leaf": "#2f9e5f"},
    {"petal": "#ff9f43", "center": "#fff3b0", "leaf": "#3d9a5c"},
    {"petal": "#5b8cff", "center": "#ffe566", "leaf": "#2d8a4e"},
    {"petal": "#b06cff", "center": "#ffd95a", "leaf": "#40916c"},
    {"petal": "#ff6b6b", "center": "#fff9c4", "leaf": "#52b788"},
    {"petal": "#2ec4b6", "center": "#ffd93d", "leaf": "#1b7f5e"},
    {"petal": "#ffd166", "center": "#f77f00", "leaf": "#3d9a5c"},
    {"petal": "#f72585", "center": "#ffe566", "leaf": "#2d6a4f"},
]


def build_garden_layout(
    store: ChromaStore,
    theme_beds: list[ThemeBed],
) -> list[GardenBedLayout]:
    posts_by_category: dict[str, list] = {}
    for post in store.posts:
        posts_by_category.setdefault(post.category, []).append(post)

    layouts: list[GardenBedLayout] = []

    for index, bed in enumerate(theme_beds):
        colors = FLOWER_PALETTE[index % len(FLOWER_PALETTE)]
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
