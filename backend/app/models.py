from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


GardenState = Literal["thriving", "seedling", "empty", "weed"]


class PostInput(BaseModel):
    text: str
    image_index: int


class LinkedInExtractRequest(BaseModel):
    url: str


class LinkedInExtractResponse(BaseModel):
    text: str
    image_data_url: str
    image_url: str
    source_url: str


class PostClassifyRequest(BaseModel):
    text: str
    intended_themes: list[str] = Field(..., min_length=1)


class PostTagResult(BaseModel):
    category: str
    source: Literal["intended", "other"]
    confidence: float
    reasoning: str


class AnalyzeRequest(BaseModel):
    intended_themes: list[str] = Field(..., min_length=1, max_length=5)
    current_topics: str
    natural_tendencies: str
    posts: list[PostInput] = Field(..., min_length=1)


class ThemeBed(BaseModel):
    name: str
    state: GardenState
    explanation: str
    post_count: int = 0
    alignment_score: float | None = None
    source: Literal["intended", "discovered"] = "intended"


class GardenFlower(BaseModel):
    id: str
    text_preview: str
    category: str


class GardenBedLayout(BaseModel):
    name: str
    state: GardenState
    source: Literal["intended", "discovered"]
    post_count: int = 0
    alignment_score: float | None = None
    explanation: str = ""
    color_petal: str
    color_center: str
    color_leaf: str
    flowers: list[GardenFlower] = Field(default_factory=list)


class ClusterInfo(BaseModel):
    id: int
    label: str
    post_count: int
    matched_intended_theme: str | None = None
    similarity: float | None = None


class GapSectionItem(BaseModel):
    theme: str
    explanation: str


class RepositioningAlert(BaseModel):
    triggered: bool
    message: str | None = None
    alternatives: list[str] = Field(default_factory=list)


class AnalysisResult(BaseModel):
    alignment_score: float
    alignment_label: str
    themes: list[ThemeBed]
    garden: list[GardenBedLayout]
    clusters: list[ClusterInfo]
    aligned_areas: list[GapSectionItem]
    content_gaps: list[GapSectionItem]
    overgrown_themes: list[GapSectionItem]
    underdeveloped_themes: list[GapSectionItem]
    recommendations: list[str]
    repositioning: RepositioningAlert
    summary: str
