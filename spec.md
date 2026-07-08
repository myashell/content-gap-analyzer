# Content Gap Analyzer — Implementation Spec

**Version:** 0.1.0 (demo)  
**Theme:** Content Garden  
**Status:** Marketing demo — stateless, Dockerized

This document describes the **current implementation** as built, not the original product brief.

---

## 1. Overview

Content Gap Analyzer is a web application that helps creators identify the gap between their **intended personal brand** and their **actual content output**.

Users define positioning themes, paste public LinkedIn post URLs, and receive:

- AI-judged post categories
- A pixel-art **Content Garden** (one flower per post, grouped by category bed)
- A structured **Content Gap Report**
- Actionable **recommendations**
- A conditional **repositioning alert**

The experience is designed for a small marketing campaign demo: no authentication, no persistence, single-session analysis.

---

## 2. Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Next.js Frontend (port 3001)                                   │
│  Input form · Pixel garden · Gap report · Recommendations       │
└────────────────────────────┬────────────────────────────────────┘
                             │ HTTP
┌────────────────────────────▼────────────────────────────────────┐
│  FastAPI Backend (port 8000)                                    │
│                                                                 │
│  LinkedIn extract → LLM classify → CLIP embed → ChromaDB        │
│  → KMeans cluster → Gap analysis → Cursor narrative             │
└────────────────────────────┬────────────────────────────────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
     Cursor Cloud API   CLIP (local)   ChromaDB (in-memory)
     (Composer 2.5)     transformers    ephemeral
```

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 15, React 19, Tailwind CSS |
| Backend | FastAPI, Python 3.12 (Docker) |
| Embeddings | `openai/clip-vit-base-patch32` via Hugging Face Transformers |
| Vector store | ChromaDB in-memory (`chromadb.Client()`) |
| Clustering | scikit-learn KMeans |
| Post classification | Cursor Composer 2.5 (batch LLM judge) |
| Narrative report | Cursor Composer 2.5 via Cloud REST API |
| LinkedIn ingestion | httpx + BeautifulSoup (OG tags, JSON-LD, oEmbed) |
| Deploy | Docker Compose (frontend + backend) |

---

## 3. User Flow

1. User lands on the tool.
2. User enters **3–5 intended themes** (“what do you want to be known for?”).
3. User describes **current topics** and **natural tendencies** (free text).
4. User pastes **public LinkedIn post URLs** and clicks **Fetch** per post.
   - Backend extracts post text + image.
   - If themes are set, Composer classifies the post (preview badge + reasoning).
5. User clicks **Analyze content gaps** (or **Try sample** for demo data).
6. Backend re-extracts URLs, batch-classifies all posts, embeds, clusters, scores gaps, generates narrative.
7. User receives:
   - Pixel Content Garden
   - Content Gap Report
   - Recommendations
   - Repositioning alert (if alignment is low)

**Try sample** loads 10 pre-built post+image pairs with pre-classified categories for instant demo.

---

## 4. Input Collection

### Required user inputs

| Field | Type | Description |
|-------|------|-------------|
| Intended themes | 1–5 strings | What the user wants to be known for |
| Current topics | Free text | Self-reported content mix |
| Natural tendencies | Free text | What feels easy/natural to create |
| Post URLs | 1+ LinkedIn URLs | Public posts assumed to include images |

### LinkedIn URL extraction

- Endpoint: `POST /api/linkedin/extract`
- Fetches the public LinkedIn page server-side.
- Extracts text from Open Graph metadata, JSON-LD, and oEmbed fallback.
- Extracts image from `og:image` / `twitter:image`.
- Downloads image bytes for CLIP embedding.
- Supports `sample://` URLs for bundled demo data.

### Assumptions

- Posts are **public** (no login wall).
- Posts include an **image** (required for CLIP multimodal embedding).
- Text may be truncated if LinkedIn only exposes OG metadata.

---

## 5. AI Analysis Pipeline

Analysis runs entirely on `POST /api/analyze` in this order:

### Step 1 — Extract posts

For each URL, `linkedin_extractor.py` returns `{ text, image_bytes }`.

### Step 2 — LLM classification (primary categorization)

`post_tagger.py` sends all post texts to **Cursor Composer 2.5** in a **single batch prompt**.

Each post is classified as:

| Output | Meaning |
|--------|---------|
| `source: "intended"` + `category` | Matches one of the user's stated themes exactly |
| `source: "other"` + `category` | Custom short label (e.g. “Team culture & hiring”) |

Also returns `confidence` and `reasoning` per post.

**Fallback:** If Cursor is unavailable, classification falls back to CLIP text-embedding cosine similarity against theme names.

**Preview:** `POST /api/posts/classify` classifies a single post on Fetch (same logic).

### Step 3 — CLIP embedding

`embeddings.py` embeds each post as one vector:

1. Text → CLIP text encoder
2. Image → CLIP image encoder
3. Combined vector = average of text + image embeddings (L2-normalized)

Model: `openai/clip-vit-base-patch32` (~400MB download on first run).

### Step 4 — ChromaDB storage

`chroma_store.py` stores each post in an ephemeral in-memory collection with:

- `embedding`
- `document` (post text)
- `metadata`: `post_id`, `category`, `category_source`

### Step 5 — KMeans clustering (supplementary)

`clustering.py` clusters post embeddings with KMeans (`k = min(5, max(2, n/3))`).

Clusters provide supplementary visual-similarity groupings; **gap scoring uses LLM categories**, not cluster-to-theme vector matching.

### Step 6 — Gap analysis

`gap_analysis.py` compares **LLM-judged category counts** against intended themes:

| Garden state | Intended theme logic |
|--------------|----------------------|
| `thriving` | ≥ 75% of fair share of posts |
| `seedling` | Some posts, below thriving threshold |
| `empty` | Zero posts in category |
| `weed` | Overrepresented (>45% or >1.5× fair share) |

**Other categories** (`source: "other"`) appear as discovered beds; high share → `weed`.

**Alignment score:** Per-theme `min(actual_share / expected_share, 1.0)` averaged across intended themes.

`expected_share = 1 / num_intended_themes`

### Step 7 — Garden layout

`garden_layout.py` builds per-bed layout data:

- One bed per category (intended + discovered)
- One `GardenFlower` per post in that category
- Unique flower color palette per category (petal, center, leaf hex colors)

### Step 8 — Narrative generation

`cursor_ai.py` sends structured gap data to **Cursor Cloud REST API** (`POST /v1/agents`, Composer 2.5 fast).

Generates JSON narrative:

- `summary`
- `aligned_areas`, `content_gaps`, `overgrown_themes`, `underdeveloped_themes`
- `recommendations` (3–5 items)
- `repositioning` alert

**Fallback:** `narrative_fallback.py` produces deterministic copy from gap scores if Cursor fails.

---

## 6. Content Gap Report

Rendered by `GapReport.tsx` from `AnalysisResult`:

| Section | Source |
|---------|--------|
| Alignment score + label | Pre-computed in gap analysis |
| Summary | Cursor narrative (or fallback) |
| Aligned areas (top 3) | Cursor-enhanced |
| Content gaps (top 3) | Cursor-enhanced |
| Overgrown themes | Cursor-enhanced |
| Underdeveloped themes | Cursor-enhanced |
| Repositioning alert | Triggered when alignment < 35% |

---

## 7. Content Garden Visualization

Rendered by `GardenVisualization.tsx` using pixel-art components.

### Metaphor mapping

| Element | Meaning |
|---------|---------|
| Garden scene | Full content portfolio |
| Flower bed | Category / theme |
| Flower | Individual post |
| Flower color | Unique per category (consistent within bed) |
| Empty bed | Intended theme with no classified posts |
| Grass + stone path | Decorative pixel scene |

### Components

| File | Role |
|------|------|
| `GardenVisualization.tsx` | Scene layout, sections, legend |
| `PixelGardenBed.tsx` | Wooden planter bed per category |
| `PixelFlower.tsx` | SVG pixel flower per post (hover tooltip) |

### Bed sections

1. **Intended positioning** — beds for user's stated themes
2. **Other categories** — beds for LLM-discovered non-intended categories

### Visual style

- Slightly pixelated (`image-rendering: pixelated`)
- Grass tile background, wooden bed borders, stone path accent
- Pop-in animation per flower
- Hover tooltip shows post text preview

---

## 8. Recommendations Engine

- Generated by Cursor narrative step.
- Fallback generates template recommendations from gap/underdeveloped/overgrown data.
- Tone target: encouraging, human, specific (not generic).
- Surfaced in `Recommendations.tsx` as numbered list.

---

## 9. Repositioning Alert

Conditional feature, triggered when `alignment_score < 0.35`.

Returns:

- `triggered: true`
- `message` — suggests positioning refinement
- `alternatives` — 1–2 directions based on dominant “other” categories

Rendered inline in the gap report when active.

---

## 10. API Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/api/sample` | GET | Sample creator JSON (themes, posts metadata) |
| `/api/sample/images/{filename}` | GET | Sample placeholder images |
| `/api/linkedin/extract` | POST | Extract text + image from LinkedIn URL |
| `/api/posts/classify` | POST | LLM-judge single post category |
| `/api/analyze` | POST | Full pipeline: extract → classify → embed → analyze |

### `POST /api/analyze` (multipart form)

| Field | Type | Required |
|-------|------|----------|
| `intended_themes` | JSON array of strings | Yes |
| `current_topics` | string | Yes |
| `natural_tendencies` | string | Yes |
| `post_urls` | JSON array of URLs | Yes |

### `POST /api/posts/classify` (JSON)

```json
{
  "text": "Post content...",
  "intended_themes": ["Theme A", "Theme B"]
}
```

### `AnalysisResult` response (key fields)

```json
{
  "alignment_score": 0.647,
  "alignment_label": "Moderate alignment",
  "themes": [{ "name": "...", "state": "thriving", "post_count": 2, ... }],
  "garden": [{
    "name": "Theme A",
    "state": "thriving",
    "color_petal": "#e85d9b",
    "flowers": [{ "id": "post_0", "text_preview": "...", "category": "Theme A" }]
  }],
  "clusters": [{ "id": 0, "label": "...", "post_count": 3 }],
  "aligned_areas": [{ "theme": "...", "explanation": "..." }],
  "content_gaps": [],
  "overgrown_themes": [],
  "underdeveloped_themes": [],
  "recommendations": ["..."],
  "repositioning": { "triggered": false, "alternatives": [] },
  "summary": "..."
}
```

---

## 11. Data Handling

- **Stateless:** No database, no session storage.
- **ChromaDB:** In-memory only; wiped on container restart.
- **No user accounts** or long-term retention.
- **CURSOR_API_KEY** required for LLM classification and narrative (embedding fallback exists for classification only).

---

## 12. Environment & Deployment

### Environment variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CURSOR_API_KEY` | Yes | — | Cursor API key for Composer |
| `NEXT_PUBLIC_API_URL` | No | `http://localhost:8000` | Backend URL for frontend |
| `FRONTEND_PORT` | No | `3001` | Host port for frontend container |

### Docker Compose

```bash
cp .env.example .env
# Set CURSOR_API_KEY
docker compose up --build
```

| Service | Container port | Host port |
|---------|----------------|-----------|
| frontend | 3000 | 3001 (configurable) |
| backend | 8000 | 8000 |

### AI runtime note

Narrative and classification use the **Cursor Cloud REST API** (`https://api.cursor.com/v1/agents`), which works inside Docker. Analysis typically takes **30–60 seconds** (LLM classify + narrative agent runs).

---

## 13. Project Structure

```
content-gap-analyzer/
├── spec.md                    # This file
├── README.md
├── docker-compose.yml
├── .env.example
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py              # FastAPI routes
│       ├── models.py            # Pydantic schemas
│       ├── sample_data/         # Demo posts + images
│       └── services/
│           ├── linkedin_extractor.py
│           ├── post_tagger.py       # LLM category judge
│           ├── embeddings.py        # CLIP text+image
│           ├── chroma_store.py      # In-memory vector DB
│           ├── clustering.py        # KMeans
│           ├── gap_analysis.py      # Alignment scoring
│           ├── garden_layout.py     # Per-post garden data
│           ├── cursor_llm.py        # Shared Cursor API client
│           ├── cursor_ai.py         # Narrative generation
│           └── narrative_fallback.py
└── frontend/
    ├── Dockerfile
    ├── app/
    │   ├── page.tsx
    │   ├── layout.tsx
    │   └── globals.css            # Pixel garden styles
    ├── components/
    │   ├── InputForm.tsx
    │   ├── GardenVisualization.tsx
    │   ├── PixelGardenBed.tsx
    │   ├── PixelFlower.tsx
    │   ├── GapReport.tsx
    │   └── Recommendations.tsx
    └── lib/
        ├── api.ts
        └── types.ts
```

---

## 14. Known Limitations (Demo)

| Area | Limitation |
|------|------------|
| LinkedIn | Public posts only; OG text may be truncated |
| Images | Text-only posts fail extraction |
| Classification | Depends on Cursor API availability |
| Narrative | ~30–60s latency per analysis |
| CLIP | First run downloads ~400MB model weights |
| Persistence | None — refresh loses all state |
| Clustering | Supplementary only; not used for primary gap logic |
| Port 3000 | Frontend defaults to 3001 to avoid local dev conflicts |

---

## 15. Success Criteria (Current)

The demo succeeds when a user can:

- [x] Understand what they currently communicate (LLM categories + garden)
- [x] Compare against what they *think* they communicate (intended themes)
- [x] See where gaps exist (gap report + garden bed states)
- [x] Leave with content ideas (recommendations)
- [x] Visually scan their content mix (pixel garden, one flower per post)

---

## 16. Guiding Principle

This product is not about helping users create **more** content. It is about helping them create content that is **aligned**, **intentional**, and **recognizable** — visualized through the Content Garden metaphor.
