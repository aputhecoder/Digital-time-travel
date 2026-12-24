# Digital Time Machine — Bengal: A Journey Through Time

An interactive, evidence-driven historical exploration platform built for the **Mankar College Computer Science Department Project Exhibition**.

Visitors can explore the historical, geographical, political, architectural, and cultural transformation of Bengal from **1757 to the present day** in **English** and **Bengali (বাংলা)**.

## Core Principles

- **Zero Hardcoded Historical Datasets**: Locations, events, narratives, landmarks, and photographs are retrieved dynamically on demand from OpenStreetMap (Nominatim & Overpass), Wikidata, Wikipedia (EN & BN), Wikimedia Commons, Internet Archive, and optional Google Custom Search / Gemini Grounding.
- **Traceable Citations**: Every historical claim, timeline event, and photograph carries explicit source URLs, retrieval timestamps, and verification status.
- **Honest Evidence Reporting**: Missing or sparse documentation is reported transparently rather than fabricated.
- **Exhibition-Ready**: Includes dedicated full-screen Exhibition Mode with large typography, one-click Bengali/English switching, inactivity auto-reset, and an offline-resilient cache of previously researched journeys.

## Quick Start (Local Development)

### 1. Backend (Django + DRF + SSE)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 8000
```

### 2. Frontend (Next.js App Router + TypeScript + MapLibre + Three.js)

```powershell
cd frontend
npm install --legacy-peer-deps
npm run dev
```

Open `http://localhost:3000`.

### 3. Production Deployment (Docker Compose + Traefik + PostGIS + Redis + Celery)

1. Copy `.env.example` to `.env` and set `DJANGO_SECRET_KEY`, `POSTGRES_PASSWORD`, and optional `GEMINI_API_KEY` / `GOOGLE_SEARCH_API_KEY`.
2. Run:
   ```bash
   docker compose up --build -d
   ```

## Testing

```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

```powershell
cd frontend
npm run build
```
