import logging
import time
from django.core.cache import cache
from django.conf import settings
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def check_rate_limit(client_key: str, limit: int | None = None, window_seconds: int = 60) -> bool:
    """Return True if request is allowed, False if rate limit exceeded."""
    max_req = limit or settings.RESEARCH_RATE_LIMIT_PER_MINUTE
    bucket = int(time.time() // window_seconds)
    cache_key = f"rl:{client_key}:{bucket}"
    current = cache.get(cache_key, 0)
    if current >= max_req:
        return False
    cache.set(cache_key, current + 1, timeout=window_seconds + 5)
    return True


def clean_exception_handler(exc, context):
    """Ensure API errors return structured JSON without exposing stack traces."""
    response = exception_handler(exc, context)
    if response is not None:
        return response
    logger.exception("Unhandled API exception: %s", exc)
    return Response(
        {
            "error": "An unexpected error occurred while processing your request.",
            "code": "internal_error",
        },
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
