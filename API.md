# API Reference (`/api/v1/`)

## Health
- `GET /api/v1/health/` — Returns database and cache health status (`healthy` / `degraded`).

## Locations
- `GET /api/v1/locations/resolve/?q=<place>&year=<1757..2026>` — Dynamically resolves coordinates, Bengali name, alternative historical names, and Bengal territorial context.
- `GET /api/v1/locations/suggest/?q=<partial>` — Autocomplete location suggestions via Nominatim.
- `GET /api/v1/locations/context/?year=<1757..2026>` — Historical Bengal territorial context for the requested year.

## Dynamic Historical Research
- `GET /api/v1/research/stream/?q=<place>&year=<1757..2026>&lang=<en|bn>&refresh=<true|false>` — **Server-Sent Events (SSE)** streaming real pipeline stages (`locating`, `searching_archives`, `reviewing_sources`, `building_timeline`, `discovering_photos`, `synthesizing`, `complete`).
- `GET /api/v1/research/query/?q=<place>&year=<1757..2026>&lang=<en|bn>` — Synchronous JSON research response.
- `GET /api/v1/research/featured-photos/` — Dynamically retrieved historical Bengal photographs from Wikimedia Commons.
- `GET /api/v1/research/cached/` — Lists previously researched journeys stored in the database for offline-resilient exhibition mode.

## AI Historical Guide
- `POST /api/v1/guide/ask/?stream=true` — Body: `{ "question": "...", "location": "...", "year": 1857, "language": "en"|"bn", "audience": "general"|"student" }`. Streams grounded answers with clickable `references`.

## Audio Narration
- `POST /api/v1/narration/synthesize/` — Body: `{ "location": "...", "year": 1857, "language": "en"|"bn" }`. Generates MP3 narration from the verified narrative and returns `audio_url` + timed `transcript` segments.
