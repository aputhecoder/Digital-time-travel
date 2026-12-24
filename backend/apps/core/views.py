from django.core.cache import cache
from django.db import connection
from rest_framework.decorators import api_view
from rest_framework.response import Response


@api_view(["GET"])
def health_check(request):
    """Health check endpoint verifying database and cache connectivity."""
    db_ok = True
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except Exception:
        db_ok = False

    cache_ok = True
    try:
        cache.set("health_ping", "ok", timeout=10)
        cache_ok = cache.get("health_ping") == "ok"
    except Exception:
        cache_ok = False

    overall = "healthy" if (db_ok and cache_ok) else "degraded"
    return Response(
        {
            "status": overall,
            "database": "ok" if db_ok else "error",
            "cache": "ok" if cache_ok else "error",
        },
        status=200 if overall == "healthy" else 503,
    )
