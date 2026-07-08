# Content Gap Analyzer

An AI-powered demo that helps creators identify the gap between their intended personal brand and their actual content output. Uses CLIP embeddings (text + image), in-memory ChromaDB clustering, and Cursor Composer for narrative insights.

## Architecture

- **Frontend**: Next.js — input form, Content Garden visualization, gap report
- **Backend**: FastAPI — CLIP embedding, ChromaDB, KMeans clustering, gap scoring
- **AI**: Cursor SDK (`composer-2.5`) via local agents for report narrative

## Prerequisites

- Docker & Docker Compose (for containerized run)
- **OR** Node 20+, Python 3.12+ (for local dev; `cursor-sdk` requires Python 3.10+)
- [Cursor API key](https://cursor.com/dashboard/integrations) in `CURSOR_API_KEY`
- **Cursor Desktop** installed (required for local agent bridge)

## Quick start (Docker)

```bash
cp .env.example .env
# Add your CURSOR_API_KEY to .env

docker compose up --build
```

Open http://localhost:3001 (or the port set in `FRONTEND_PORT`; default is 3001 to avoid conflicts with other dev servers on 3000).

> **Note:** Cursor SDK local agents require Cursor Desktop on the host. The Docker backend mounts `~/.cursor` read-only to access the bridge. If AI calls fail inside Docker, run the backend locally instead (see below).

## Local development

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

export CURSOR_API_KEY=your_key_here
uvicorn app.main:app --reload --port 8000
```

First run downloads the CLIP model (~400MB).

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3001 (or the port set in `FRONTEND_PORT`; default is 3001 to avoid conflicts with other dev servers on 3000).

## Usage

1. Enter 3–5 intended themes ("what you want to be known for")
2. Describe current topics and natural tendencies
3. Paste public LinkedIn post URLs and click **Fetch** — Composer auto-tags each post
4. Click **Analyze content gaps**
5. Review your Content Garden, gap report, and recommendations

## LinkedIn URL extraction

Paste a public LinkedIn post URL (e.g. `https://www.linkedin.com/posts/...`). The backend fetches the page and extracts post text and image metadata.

## How clustering works

Each post is embedded with CLIP (text + image averaged into one vector), stored in in-memory ChromaDB, and clustered with KMeans. Garden beds represent:

- **Intended themes** — your stated positioning
- **Discovered clusters** — themes found in actual content

Bed states: thriving, seedling, empty plot, overgrown (weed)

## API

| Endpoint | Method | Description |
|---|---|---|
| `/health` | GET | Health check |
| `/api/sample` | GET | Sample creator data |
| `/api/sample/images/{name}` | GET | Sample images |
| `/api/posts/classify` | POST | LLM-judge a single post's category |
| `/api/analyze` | POST | Extract, classify, and analyze LinkedIn post URLs |

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `CURSOR_API_KEY` | Yes | Cursor API key for Composer |
| `NEXT_PUBLIC_API_URL` | No | Backend URL (default: `http://localhost:8000`) |

## Project structure

```
content-gap-analyzer/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── models.py
│   │   ├── sample_data/
│   │   └── services/
│   │       ├── embeddings.py
│   │       ├── chroma_store.py
│   │       ├── clustering.py
│   │       ├── gap_analysis.py
│   │       └── cursor_ai.py
│   └── Dockerfile
├── frontend/
│   ├── app/
│   └── components/
├── docker-compose.yml
└── .env.example
```
