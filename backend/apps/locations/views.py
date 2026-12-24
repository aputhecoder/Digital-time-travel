from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.core.exceptions import check_rate_limit
from apps.locations.services import (
    get_historical_bengal_context,
    resolve_location,
    suggest_locations,
)


@api_view(["GET"])
def resolve_location_view(request):
    """Resolve a location name (including historical spellings) to coordinates & metadata."""
    client_ip = request.META.get("REMOTE_ADDR", "unknown")
    if not check_rate_limit(f"loc:{client_ip}"):
        return Response({"error": "Rate limit exceeded. Please wait a moment."}, status=429)

    q = (request.query_params.get("q") or "").strip()
    if not q:
        return Response({"error": "Query parameter 'q' is required."}, status=status.HTTP_400_BAD_REQUEST)

    year_raw = request.query_params.get("year")
    year = 1857
    if year_raw:
        try:
            year = max(1757, min(2026, int(year_raw)))
        except ValueError:
            pass

    force = request.query_params.get("refresh") == "true"
    resolved = resolve_location(q, force_refresh=force)
    if not resolved:
        return Response(
            {"error": f"Could not resolve geographical location for '{q}'."},
            status=status.HTTP_404_NOT_FOUND,
        )

    resolved["historical_context"] = get_historical_bengal_context(year)
    return Response(resolved)


@api_view(["GET"])
def suggest_locations_view(request):
    """Autocomplete location search via OpenStreetMap Nominatim."""
    q = (request.query_params.get("q") or "").strip()
    if len(q) < 2:
        return Response({"suggestions": []})
    suggestions = suggest_locations(q)
    return Response({"suggestions": suggestions})


@api_view(["GET"])
def historical_context_view(request):
    """Return historical Bengal territorial context for a requested year."""
    try:
        year = max(1757, min(2026, int(request.query_params.get("year", 1857))))
    except ValueError:
        year = 1857
    return Response(get_historical_bengal_context(year))
