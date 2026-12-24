import logging
import re
from apps.core.security import safe_fetch_json, sanitize_untrusted_text
from apps.research.providers.base import PhotoCandidate

logger = logging.getLogger(__name__)
COMMONS_API_URL = "https://commons.wikimedia.org/w/api.php"


def fetch_wikimedia_photos(location_name: str, alt_names: list[str] | None = None, limit: int = 10) -> list[PhotoCandidate]:
    """Search Wikimedia Commons for authentic historical and contemporary photographs."""
    queries = [f"{location_name} historical", location_name, f"{location_name} Bengal"]
    if alt_names:
        for alt in alt_names[:1]:
            if alt.isascii():
                queries.append(f"{alt} India OR Bengal")

    seen_urls: set[str] = set()
    photos: list[PhotoCandidate] = []

    for q in queries:
        if len(photos) >= limit:
            break
        try:
            data = safe_fetch_json(
                COMMONS_API_URL,
                params={
                    "action": "query",
                    "generator": "search",
                    "gsrsearch": f"filetype:bitmap {q}",
                    "gsrnamespace": 6,
                    "gsrlimit": 8,
                    "prop": "imageinfo",
                    "iiprop": "url|extmetadata|mime|size",
                    "iiurlwidth": 960,
                    "format": "json",
                },
            )
            if not isinstance(data, dict):
                continue
            pages = (data.get("query") or {}).get("pages") or {}
            for page in pages.values():
                info_list = page.get("imageinfo") or []
                if not info_list:
                    continue
                info = info_list[0]
                mime = (info.get("mime") or "").lower()
                if not mime.startswith("image/") or "svg" in mime:
                    continue
                image_url = info.get("url") or ""
                thumb_url = info.get("thumburl") or image_url
                if not image_url or image_url in seen_urls:
                    continue

                ext = info.get("extmetadata") or {}
                title_raw = page.get("title", "").replace("File:", "")
                desc_raw = _ext_val(ext, "ImageDescription") or title_raw
                date_raw = _ext_val(ext, "DateTimeOriginal") or _ext_val(ext, "DateTime")
                artist_raw = _ext_val(ext, "Artist") or _ext_val(ext, "Credit") or "Wikimedia Commons Contributor"
                license_name = _ext_val(ext, "LicenseShortName") or "Wikimedia Commons License"
                license_url = _ext_val(ext, "LicenseUrl")

                capture_year = _extract_year(date_raw) or _extract_year(title_raw) or _extract_year(desc_raw)
                is_historical = bool(capture_year and capture_year <= 1985) or any(
                    kw in (title_raw + " " + desc_raw).lower()
                    for kw in ("18", "19", "colonial", "old", "archive", "vintage", "british", "palace", "rajbari")
                )
                period_label = str(capture_year) if capture_year else ("Historical Archive" if is_historical else "Contemporary")

                seen_urls.add(image_url)
                photos.append(
                    PhotoCandidate(
                        title=sanitize_untrusted_text(title_raw.rsplit(".", 1)[0])[:240],
                        image_url=image_url,
                        thumb_url=thumb_url,
                        source_url=info.get("descriptionurl") or image_url,
                        capture_year=capture_year,
                        period_label=period_label,
                        photographer_or_archive=sanitize_untrusted_text(artist_raw)[:200],
                        license_name=sanitize_untrusted_text(license_name)[:100],
                        license_url=license_url[:500] if license_url.startswith("http") else "",
                        is_historical=is_historical,
                        subject_hint=location_name.lower(),
                    )
                )
                if len(photos) >= limit:
                    break
        except Exception as exc:
            logger.warning("Wikimedia Commons photo fetch failed for %s: %s", q, exc)

    return photos


def _ext_val(ext: dict, key: str) -> str:
    val = (ext.get(key) or {}).get("value", "")
    return sanitize_untrusted_text(str(val))


def _extract_year(text: str) -> int | None:
    match = re.search(r"\b(17\d{2}|18\d{2}|19\d{2}|20[0-2]\d)\b", text or "")
    if match:
        return int(match.group(1))
    return None
