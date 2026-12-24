import json
from django.core.cache import cache
from django.http import StreamingHttpResponse
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.core.exceptions import check_rate_limit
from apps.research.engine import run_research_pipeline_stream
from apps.research.models import ResearchSession
from apps.research.providers.wikimedia_commons_provider import fetch_wikimedia_photos


@api_view(["GET"])
def research_stream_view(request):
    """Stream dynamic historical research progress and final payload via Server-Sent Events."""
    client_ip = request.META.get("REMOTE_ADDR", "unknown")
    if not check_rate_limit(f"research:{client_ip}"):
        return Response({"error": "Rate limit exceeded. Please wait before starting another search."}, status=429)

    q = (request.query_params.get("q") or "").strip()
    if not q:
        return Response({"error": "Query parameter 'q' is required."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        year = max(1757, min(2026, int(request.query_params.get("year", 1857))))
    except ValueError:
        year = 1857

    lang = "bn" if request.query_params.get("lang") == "bn" else "en"
    refresh = request.query_params.get("refresh") == "true"

    def event_stream():
        for event in run_research_pipeline_stream(query=q, year=year, language=lang, force_refresh=refresh):
            stage = event.get("stage", "progress")
            yield f"event: {stage}\ndata: {json.dumps(event, ensure_ascii=False)}\n\n"

    response = StreamingHttpResponse(event_stream(), content_type="text/event-stream")
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"
    return response


@api_view(["GET"])
def research_sync_view(request):
    """Synchronous JSON endpoint returning the final research payload."""
    client_ip = request.META.get("REMOTE_ADDR", "unknown")
    if not check_rate_limit(f"research:{client_ip}"):
        return Response({"error": "Rate limit exceeded."}, status=429)

    q = (request.query_params.get("q") or "").strip()
    if not q:
        return Response({"error": "Query parameter 'q' is required."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        year = max(1757, min(2026, int(request.query_params.get("year", 1857))))
    except ValueError:
        year = 1857

    lang = "bn" if request.query_params.get("lang") == "bn" else "en"
    refresh = request.query_params.get("refresh") == "true"

    final_data = None
    error_msg = None
    for event in run_research_pipeline_stream(query=q, year=year, language=lang, force_refresh=refresh):
        if event.get("stage") == "complete":
            final_data = event.get("data")
        elif event.get("stage") == "error":
            error_msg = event.get("message")

    if error_msg or not final_data:
        return Response({"error": error_msg or "Research failed."}, status=status.HTTP_404_NOT_FOUND)
    return Response(final_data)


@api_view(["GET"])
def featured_historical_photos_view(request):
    """Dynamically retrieve authentic historical Bengal photographs from Wikimedia Commons for the landing page."""
    cache_key = "featured:bengal:photos:v1"
    cached = cache.get(cache_key)
    if cached is not None:
        return Response({"photographs": cached})

    photos = fetch_wikimedia_photos("Calcutta Bengal 19th century", ["Bengal Presidency"], limit=6)
    serialized = [
        {
            "title": p.title,
            "image_url": p.image_url,
            "thumb_url": p.thumb_url,
            "capture_year": p.capture_year,
            "period_label": p.period_label,
            "photographer_or_archive": p.photographer_or_archive,
            "license_name": p.license_name,
            "source_url": p.source_url,
        }
        for p in photos
    ]
    cache.set(cache_key, serialized, timeout=43200)
    return Response({"photographs": serialized})


@api_view(["GET"])
def cached_journeys_view(request):
    """List previously researched journeys stored in the database for exhibition offline resilience."""
    sessions = ResearchSession.objects.filter(status="completed").select_related("location")[:20]
    items = [
        {
            "cache_key": s.cache_key,
            "location_name": s.location.canonical_name,
            "bengali_name": s.location.bengali_name,
            "requested_year": s.requested_year,
            "period_start": s.period_start,
            "period_end": s.period_end,
            "language": s.language,
            "evidence_status": s.evidence_status,
            "updated_at": s.updated_at.isoformat(),
        }
        for s in sessions
    ]
    return Response({"journeys": items})
