import logging
import re
from urllib.parse import quote

from apps.core.security import safe_fetch_json, sanitize_untrusted_text
from apps.research.providers.base import SourceCandidate

logger = logging.getLogger(__name__)


def fetch_wikipedia_sources(
    title_en: str,
    title_bn: str,
    query_fallback: str,
    language: str = "en",
) -> list[SourceCandidate]:
    """Fetch structured sections and excerpts from English and Bengali Wikipedia APIs."""
    results: list[SourceCandidate] = []
    targets = []
    if language == "bn":
        if title_bn:
            targets.append(("bn", title_bn))
        if title_en:
            targets.append(("en", title_en))
    else:
        if title_en:
            targets.append(("en", title_en))
        if title_bn:
            targets.append(("bn", title_bn))

    if not targets:
        # Search Wikipedia dynamically
        found_en = _search_wiki_title("en", query_fallback)
        if found_en:
            targets.append(("en", found_en))
        found_bn = _search_wiki_title("bn", query_fallback)
        if found_bn:
            targets.append(("bn", found_bn))

    for lang_code, page_title in targets[:2]:
        candidate = _fetch_single_wiki_page(lang_code, page_title)
        if candidate:
            results.append(candidate)

    return results


def _search_wiki_title(lang_code: str, query: str) -> str:
    url = f"https://{lang_code}.wikipedia.org/w/api.php"
    try:
        data = safe_fetch_json(
            url,
            params={
                "action": "query",
                "list": "search",
                "srsearch": query,
                "format": "json",
                "srlimit": 3,
            },
        )
        if isinstance(data, dict):
            hits = (data.get("query") or {}).get("search") or []
            if hits:
                return hits[0].get("title", "")
    except Exception as exc:
        logger.warning("Wikipedia search failed (%s): %s", lang_code, exc)
    return ""


def _fetch_single_wiki_page(lang_code: str, page_title: str) -> SourceCandidate | None:
    url = f"https://{lang_code}.wikipedia.org/w/api.php"
    try:
        data = safe_fetch_json(
            url,
            params={
                "action": "query",
                "titles": page_title,
                "prop": "extracts|info",
                "explaintext": 1,
                "inprop": "url",
                "redirects": 1,
                "format": "json",
            },
        )
        if not isinstance(data, dict):
            return None
        pages = (data.get("query") or {}).get("pages") or {}
        for page_id, page in pages.items():
            if page_id == "-1":
                continue
            raw_text = page.get("extract") or ""
            clean_text = sanitize_untrusted_text(raw_text)
            if not clean_text:
                continue
            sections = _split_wiki_sections(clean_text)
            full_url = page.get("fullurl") or f"https://{lang_code}.wikipedia.org/wiki/{quote(page_title.replace(' ', '_'))}"
            return SourceCandidate(
                title=f"{page.get('title', page_title)} — Wikipedia ({lang_code.upper()})",
                url=full_url,
                domain=f"{lang_code}.wikipedia.org",
                source_category="encyclopedia",
                excerpt=clean_text[:6000],
                sections=sections,
            )
    except Exception as exc:
        logger.warning("Wikipedia page fetch failed (%s, %s): %s", lang_code, page_title, exc)
    return None


def _split_wiki_sections(text: str) -> dict[str, str]:
    """Split Wikipedia plain-text extract into heading -> body dictionary."""
    sections: dict[str, str] = {}
    parts = re.split(r"\n==+\s*(.+?)\s*==+\n", text)
    if parts:
        sections["overview"] = parts[0].strip()[:2500]
    for idx in range(1, len(parts) - 1, 2):
        heading = parts[idx].strip().lower()
        body = parts[idx + 1].strip()
        if body and heading not in {"see also", "references", "external links", "further reading"}:
            sections[heading] = body[:2500]
    return sections
