import logging
from apps.core.security import safe_fetch_json, sanitize_untrusted_text
from apps.research.providers.base import SourceCandidate

logger = logging.getLogger(__name__)
IA_SEARCH_URL = "https://archive.org/advancedsearch.php"


def fetch_internet_archive_sources(location_name: str, limit: int = 4) -> list[SourceCandidate]:
    """Query Internet Archive for historical gazetteers, books, and Bengal archival records."""
    sources: list[SourceCandidate] = []
    try:
        query = f'("{location_name}" AND (Bengal OR gazetteer OR history)) AND mediatype:(texts)'
        data = safe_fetch_json(
            IA_SEARCH_URL,
            params={
                "q": query,
                "fl[]": ["identifier", "title", "description", "year", "creator"],
                "rows": limit,
                "page": 1,
                "output": "json",
            },
        )
        if not isinstance(data, dict):
            return sources
        docs = ((data.get("response") or {}).get("docs")) or []
        for doc in docs:
            ident = doc.get("identifier")
            if not ident:
                continue
            title = sanitize_untrusted_text(str(doc.get("title") or ident))
            desc = doc.get("description") or ""
            if isinstance(desc, list):
                desc = " ".join(str(x) for x in desc)
            excerpt = sanitize_untrusted_text(str(desc))[:1200]
            year = str(doc.get("year") or "")
            sources.append(
                SourceCandidate(
                    title=f"{title} (Internet Archive)",
                    url=f"https://archive.org/details/{ident}",
                    domain="archive.org",
                    source_category="gazetteer" if "gazetteer" in title.lower() else "museum_library",
                    excerpt=excerpt or f"Digitized historical text archived at Internet Archive: {title}.",
                    publication_date=year,
                )
            )
    except Exception as exc:
        logger.warning("Internet Archive search failed for %s: %s", location_name, exc)
    return sources
