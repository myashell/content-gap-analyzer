"""Regression tests for weed-threshold OR logic and LinkedIn URL normalization."""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.services.chroma_store import StoredPost  # noqa: E402
from app.services.gap_analysis import analyze_gaps  # noqa: E402
from app.services.linkedin_extractor import (  # noqa: E402
    LinkedInExtractionError,
    validate_linkedin_url,
)


class FakeStore:
    def __init__(self, posts: list[StoredPost]):
        self.posts = posts


def _post(category: str, idx: int, source: str = "intended") -> StoredPost:
    return StoredPost(
        id=f"{category}-{source}-{idx}",
        text=f"Post about {category}",
        embedding=np.zeros(4),
        category=category,
        category_source=source,
        cluster_id=0,
    )


def test_weed_when_above_45_percent_even_if_below_1_5x_fair_share():
    # 2 themes → fair share 50%, 1.5× = 75%. A 60% theme must still be weed via >45%.
    themes = ["Leadership", "Engineering"]
    posts = [_post("Leadership", i) for i in range(6)] + [
        _post("Engineering", i) for i in range(4)
    ]
    result = analyze_gaps(
        FakeStore(posts),
        themes,
        cluster_labels=np.zeros(len(posts), dtype=int),
        centroids=np.zeros((1, 2)),
        current_topics="",
        natural_tendencies="",
    )
    leadership = next(t for t in result["themes"] if t.name == "Leadership")
    assert leadership.state == "weed"


def test_weed_when_above_1_5x_fair_share_even_if_below_45_percent():
    # 5 themes → fair share 20%, 1.5× = 30%. A 40% theme must be weed via relative share.
    themes = ["A", "B", "C", "D", "E"]
    posts = [_post("A", i) for i in range(4)] + [_post("B", i) for i in range(6)]
    result = analyze_gaps(
        FakeStore(posts),
        themes,
        cluster_labels=np.zeros(len(posts), dtype=int),
        centroids=np.zeros((1, 2)),
        current_topics="",
        natural_tendencies="",
    )
    theme_a = next(t for t in result["themes"] if t.name == "A")
    assert theme_a.state == "weed"


def test_not_weed_at_fair_share():
    themes = ["A", "B", "C", "D", "E"]
    posts = [_post(t, i) for t in themes for i in range(2)]
    result = analyze_gaps(
        FakeStore(posts),
        themes,
        cluster_labels=np.zeros(len(posts), dtype=int),
        centroids=np.zeros((1, 2)),
        current_topics="",
        natural_tendencies="",
    )
    for theme in result["themes"]:
        if theme.source == "intended":
            assert theme.state != "weed"


@pytest.mark.parametrize(
    "url",
    [
        "www.linkedin.com/posts/foo-activity-123",
        "linkedin.com/posts/foo-activity-123",
        "https://www.linkedin.com/posts/foo-activity-123",
        "https://linkedin.com/posts/foo-activity-123",
    ],
)
def test_validate_linkedin_url_accepts_bare_hosts(url: str):
    cleaned = validate_linkedin_url(url)
    assert cleaned.startswith("https://")
    assert "linkedin.com" in cleaned


def test_validate_linkedin_url_rejects_non_linkedin():
    with pytest.raises(LinkedInExtractionError):
        validate_linkedin_url("https://example.com/posts/foo")
