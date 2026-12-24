# Architecture — Digital Time Machine

## System Overview

```
Visitor Browser (Next.js 16 + MapLibre GL + React Three Fiber)
   │
   ├─► REST & SSE (/api/v1/research/stream/)
   ▼
Traefik Reverse Proxy
   │
   ├─► Django + DRF (ASGI / Uvicorn)
   │      ├── apps/locations  → Nominatim + Wikidata dynamic resolution
   │      ├── apps/research   → Concurrent provider pipeline + Gemini / Extractive synthesis
   │      ├── apps/guide      → Grounded conversational AI Historical Guide (SSE)
   │      ├── apps/narration  → Bengali & English gTTS synthesis + transcript alignment
   │      └── apps/core       → SSRF protection, HTML sanitization, rate limiting, healthcheck
   │
   ├─► PostgreSQL + PostGIS (persisted ResearchSessions, Landmarks, Sources, Assets)
   └─► Redis + Celery (caching, deduplication, background pre-warming)
```

## Security & Research Integrity

1. **SSRF Protection (`apps/core/security.py`)**: All external HTTP calls validate `http`/`https` schemes, resolve DNS, and reject loopback, private, link-local, or reserved IP addresses.
2. **Untrusted Content Sanitization**: Retrieved HTML is stripped of executable tags via BeautifulSoup & `bleach`, and common prompt-injection directives are neutralized before any AI synthesis.
3. **Period Bucketing & Debouncing**: Timeline scrubbing maps years (`1757–2026`) into 6 documented historical eras and debounces frontend requests, cancelling obsolete streams via `AbortController`.
4. **Honest 3D & Photo Comparison**: Direct before-and-after photo sliders are enabled only when both historical and contemporary photographs are retrieved; conceptual 3D models are shown only for 3D-eligible architectural landmarks and are explicitly labeled as conceptual representations.
