import logging
from urllib.parse import urlparse
from django.conf import settings
from apps.core.security import safe_fetch_json, sanitize_untrusted_text
from apps.research.providers.base import SourceCandidate

logger = logging.getLogger(__name__)
GOOGLE_CSE_URL = "https://www.googleapis.com/customsearch/v1"


def fetch_google_custom_search(query: str, limit: int = 5) -> list[SourceCandidate]:
    """Optional official Google Custom Search JSON API adapter (no scraping)."""
    api_key = getattr(settings, "GOOGLE_SEARCH_API_KEY", "")
    cx = getattr(settings, "GOOGLE_SEARCH_CX", "")
    if not api_key or not cx:
        return []

    sources: list[SourceCandidate] = []
    try:
        data = safe_fetch_json(
            GOOGLE_CSE_URL,
            params={
                "key": api_key,
                "cx": cx,
                "q": query,
                "num": min(limit, 10),
            },
        )
        if not isinstance(data, dict):
            return sources
        for item in data.get("items") or []:
            url = item.get("link") or ""
            if not url.startswith("http"):
                continue
            domain = urlparse(url).netloc.lower()
            category = _classify_domain(domain)
            sources.append(
                SourceCandidate(
                    title=sanitize_untrusted_text(item.get("title") or url),
                    url=url,
                    domain=domain,
                    source_category=category,
                    excerpt=sanitize_untrusted_text(item.get("snippet") or ""),
                )
            )
    except Exception as exc:
        logger.warning("Google Custom Search failed for %s: %s", query, exc)
    return sources


def _classify_domain(domain: str) -> str:
    if any(k in domain for k in (".gov.in", "asi.nic.in", "gov.bd", "wb.gov.in")):
        return "government_archive"
    if any(k in domain for k in ("archive.org", "museum", "library", "bl.uk", "loc.gov")):
        return "museum_library"
    if any(k in domain for k in (".edu", ".ac.in", "jstor", "scholar")):
        return "academic"
    if "wikipedia.org" in domain or "banglapedia" in domain:
        return "encyclopedia"
    return "web_search"
