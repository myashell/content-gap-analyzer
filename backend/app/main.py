from __future__ import annotations

import json
import logging
from pathlib import Path

from fastapi import FastAPI, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from app.models import (
    AnalysisResult,
    LinkedInExtractRequest,
    LinkedInExtractResponse,
    PostClassifyRequest,
    PostTagResult,
)
from app.services.chroma_store import ChromaStore
from app.services.clustering import cluster_embeddings
from app.services.cursor_ai import generate_narrative, merge_results
from app.services.embeddings import embed_post_pair
from app.services.gap_analysis import analyze_gaps
from app.services.linkedin_extractor import (
    LinkedInExtractionError,
    data_url_to_bytes,
    extract_linkedin_post,
    image_to_data_url,
)
from app.services.post_tagger import classify_post, classify_posts_batch

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Content Gap Analyzer", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SAMPLE_DIR = Path(__file__).resolve().parent / "sample_data"


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/api/sample")
def get_sample() -> dict:
    sample_path = SAMPLE_DIR / "sample.json"
    if not sample_path.exists():
        raise HTTPException(status_code=404, detail="Sample data not found")
    return json.loads(sample_path.read_text())


@app.get("/api/sample/images/{filename}")
def get_sample_image(filename: str) -> FileResponse:
    safe_name = Path(filename).name
    image_path = SAMPLE_DIR / safe_name
    if not image_path.exists() or image_path.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp"}:
        raise HTTPException(status_code=404, detail="Sample image not found")
    return FileResponse(image_path)


@app.post("/api/linkedin/extract", response_model=LinkedInExtractResponse)
def extract_linkedin(request: LinkedInExtractRequest) -> LinkedInExtractResponse:
    try:
        extracted = extract_linkedin_post(request.url)
    except LinkedInExtractionError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    return LinkedInExtractResponse(
        text=extracted.text,
        image_data_url=image_to_data_url(extracted.image_bytes, extracted.content_type),
        image_url=extracted.image_url,
        source_url=extracted.source_url,
    )


@app.post("/api/posts/classify", response_model=PostTagResult)
def classify_post_endpoint(request: PostClassifyRequest) -> PostTagResult:
    themes = [str(t).strip() for t in request.intended_themes if str(t).strip()]
    if not themes:
        raise HTTPException(status_code=400, detail="intended_themes must not be empty")
    if not request.text.strip():
        raise HTTPException(status_code=400, detail="Post text is required")

    result = classify_post(request.text.strip(), themes)
    return PostTagResult(
        category=result.category,
        source=result.source,
        confidence=result.confidence,
        reasoning=result.reasoning,
    )


@app.post("/api/analyze", response_model=AnalysisResult)
async def analyze(
    intended_themes: str = Form(...),
    current_topics: str = Form(...),
    natural_tendencies: str = Form(...),
    posts: str = Form(...),
) -> AnalysisResult:
    try:
        themes = json.loads(intended_themes)
        post_payload = json.loads(posts)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid JSON in form fields: {exc}") from exc

    if not isinstance(themes, list) or not themes:
        raise HTTPException(status_code=400, detail="intended_themes must be a non-empty JSON array")
    if not isinstance(post_payload, list) or not post_payload:
        raise HTTPException(status_code=400, detail="posts must be a non-empty JSON array")

    theme_list = [str(t).strip() for t in themes if str(t).strip()]
    extracted_posts: list[tuple[str, bytes]] = []

    for idx, post in enumerate(post_payload):
        if not isinstance(post, dict):
            raise HTTPException(status_code=400, detail=f"Post {idx + 1} must be an object")

        text = str(post.get("text", "")).strip()
        image_data_url = str(post.get("image_data_url", "")).strip()
        linkedin_url = str(post.get("linkedin_url", "")).strip()

        if text and image_data_url:
            try:
                image_bytes, _ = data_url_to_bytes(image_data_url)
            except LinkedInExtractionError as exc:
                raise HTTPException(status_code=422, detail=f"Post {idx + 1}: {exc}") from exc
            extracted_posts.append((text, image_bytes))
            continue

        if linkedin_url:
            try:
                extracted = extract_linkedin_post(linkedin_url)
            except LinkedInExtractionError as exc:
                raise HTTPException(
                    status_code=422,
                    detail=f"Post {idx + 1}: {exc}",
                ) from exc
            extracted_posts.append((extracted.text, extracted.image_bytes))
            continue

        raise HTTPException(
            status_code=400,
            detail=f"Post {idx + 1} must include text and image_data_url, or a linkedin_url",
        )

    if not extracted_posts:
        raise HTTPException(status_code=400, detail="At least one valid post is required")

    logger.info("LLM-judging categories for %d posts", len(extracted_posts))
    classifications = classify_posts_batch(
        [text for text, _ in extracted_posts],
        theme_list,
    )

    store = ChromaStore()
    for idx, ((text, image_bytes), classification) in enumerate(
        zip(extracted_posts, classifications)
    ):
        embedding = embed_post_pair(text, image_bytes)
        store.add_post(
            f"post_{idx}",
            text,
            embedding,
            category=classification.category,
            category_source=classification.source,
        )
        logger.info(
            "Post %d tagged as %s (%s) — %s",
            idx + 1,
            classification.category,
            classification.source,
            classification.reasoning,
        )

    embeddings = store.embeddings_matrix()
    labels, centroids = cluster_embeddings(embeddings)
    store.assign_clusters(labels)

    gap_data = analyze_gaps(
        store=store,
        intended_themes=theme_list,
        cluster_labels=labels,
        centroids=centroids,
        current_topics=current_topics,
        natural_tendencies=natural_tendencies,
    )

    narrative, source = generate_narrative(gap_data)
    return merge_results(gap_data, narrative, narrative_source=source)
