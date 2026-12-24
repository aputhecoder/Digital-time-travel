import logging
import re
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from django.core.cache import cache

from apps.core.security import safe_fetch_json
from apps.locations.models import ResolvedLocation

logger = logging.getLogger(__name__)

NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search"
WIKIDATA_API_URL = "https://www.wikidata.org/w/api.php"

# Historical Bengal bounding box for biasing geocoding toward Bengal region
# (West Bengal, Bangladesh, and adjoining historical Bengal areas)
BENGAL_VIEWBOX = "85.5,27.5,93.0,20.5"


def normalize_query(q: str) -> str:
    return re.sub(r"\s+", " ", (q or "").strip().lower())


def get_historical_bengal_context(year: int) -> dict[str, Any]:
    """Return verified historical territorial context for Bengal at a given year."""
    if year < 1765:
        return {
            "era_key": "late_bengal_subah",
            "era_label_en": "Late Bengal Subah & Early East India Company Ascendancy (1757–1765)",
            "era_label_bn": "পরবর্তী বাংলা সুবাহ ও ইস্ট ইন্ডিয়া কোম্পানির উত্থান (১৭৫৭–১৭৬৫)",
            "territorial_note_en": "Following the Battle of Plassey (1757), Bengal Subah encompassed present-day West Bengal, Bangladesh, Bihar, and parts of Odisha under nominal Nawabi rule with increasing East India Company control.",
            "territorial_note_bn": "১৭৫৭ সালের পলাশীর যুদ্ধের পর বাংলা সুবাহ বর্তমান পশ্চিমবঙ্গ, বাংলাদেশ, বিহার এবং ওড়িশার অংশবিশেষ নিয়ে গঠিত ছিল।",
        }
    if year < 1905:
        return {
            "era_key": "bengal_presidency",
            "era_label_en": "Bengal Presidency under British Rule (1765–1905)",
            "era_label_bn": "ব্রিটিশ শাসনাধীন বেঙ্গল প্রেসিডেন্সি (১৭৬৫–১৯০৫)",
            "territorial_note_en": "Undivided Bengal Presidency administered from Calcutta (Kolkata), spanning present-day West Bengal, Bangladesh, and neighboring eastern provinces.",
            "territorial_note_bn": "কলকাতা থেকে শাসিত অবিভক্ত বেঙ্গল প্রেসিডেন্সি, যার অন্তর্ভুক্ত ছিল বর্তমান পশ্চিমবঙ্গ, বাংলাদেশ ও পার্শ্ববর্তী অঞ্চল।",
        }
    if year < 1912:
        return {
            "era_key": "first_partition",
            "era_label_en": "First Partition of Bengal & Swadeshi Era (1905–1911)",
            "era_label_bn": "বঙ্গভঙ্গ ও স্বদেশী যুগ (১৯০৫–১৯১১)",
            "territorial_note_en": "In 1905, Bengal was partitioned into Western Bengal (with Bihar & Odisha) and Eastern Bengal & Assam, before reunification in 1911.",
            "territorial_note_bn": "১৯০৫ সালে বাংলা বিভক্ত হয়ে পশ্চিমবঙ্গ ও পূর্ববঙ্গ-আসাম গঠিত হয় এবং ১৯১১ সালে পুনরায় একত্রিত হয়।",
        }
    if year < 1947:
        return {
            "era_key": "reunited_bengal_province",
            "era_label_en": "Bengal Province & Late Colonial Period (1912–1947)",
            "era_label_bn": "বেঙ্গল প্রদেশ ও ঔপনিবেশিক শাসনের শেষ পর্যায় (১৯১২–১৯৪৭)",
            "territorial_note_en": "Reunited Bengal Province (comprising present-day West Bengal and Bangladesh) until the 1947 Partition.",
            "territorial_note_bn": "১৯১২ থেকে ১৯৪৭ সাল পর্যন্ত অবিভক্ত বেঙ্গল প্রদেশ (বর্তমান পশ্চিমবঙ্গ ও বাংলাদেশ)।",
        }
    if year < 1971:
        return {
            "era_key": "post_1947_divided_bengal",
            "era_label_en": "Post-1947 Divided Bengal: West Bengal & East Bengal (1947–1971)",
            "era_label_bn": "১৯৪৭-পরবর্তী বিভক্ত বাংলা: পশ্চিমবঙ্গ ও পূর্ব বাংলা (১৯৪৭–১৯৭১)",
            "territorial_note_en": "In 1947, historical Bengal was partitioned into West Bengal (India) and East Bengal / East Pakistan.",
            "territorial_note_bn": "১৯৪৭ সালে ঐতিহাসিক বাংলা বিভক্ত হয়ে ভারতের পশ্চিমবঙ্গ এবং পূর্ব বাংলা (পূর্ব পাকিস্তান) গঠিত হয়।",
        }
    return {
        "era_key": "modern_bengal",
        "era_label_en": "Contemporary Era: West Bengal (India) & Bangladesh (1971–Present)",
        "era_label_bn": "সমসাময়িক যুগ: পশ্চিমবঙ্গ (ভারত) ও বাংলাদেশ (১৯৭১–বর্তমান)",
        "territorial_note_en": "Historical Bengal today comprises the Indian state of West Bengal and the independent nation of Bangladesh (established 1971).",
        "territorial_note_bn": "বর্তমানে ঐতিহাসিক বাংলা ভারতের পশ্চিমবঙ্গ রাজ্য এবং স্বাধীন বাংলাদেশ রাষ্ট্র (১৯৭১) নিয়ে গঠিত।",
    }


def _fetch_nominatim(query: str, limit: int = 5) -> list[dict[str, Any]]:
    """Query OpenStreetMap Nominatim for location candidates."""
    try:
        data = safe_fetch_json(
            NOMINATIM_SEARCH_URL,
            params={
                "q": query,
                "format": "jsonv2",
                "addressdetails": 1,
                "namedetails": 1,
                "limit": limit,
                "viewbox": BENGAL_VIEWBOX,
                "bounded": 0,
                "accept-language": "en,bn",
            },
        )
        return data if isinstance(data, list) else []
    except Exception as exc:
        logger.warning("Nominatim lookup failed for %s: %s", query, exc)
        return []


def _fetch_wikidata_entity(query: str) -> dict[str, Any]:
    """Query Wikidata API for alternative historical names, Bengali label, and Wikipedia links."""
    try:
        search_res = safe_fetch_json(
            WIKIDATA_API_URL,
            params={
                "action": "wbsearchentities",
                "search": query,
                "language": "en",
                "format": "json",
                "limit": 5,
            },
        )
        if not isinstance(search_res, dict):
            return {}
        candidates = search_res.get("search") or []
        if not candidates:
            return {}

        # Prefer entities with Bengal/West Bengal/Bangladesh/district/city in description
        chosen = candidates[0]
        for item in candidates:
            desc = (item.get("description") or "").lower()
            if any(k in desc for k in ("bengal", "bangladesh", "india", "district", "city", "town", "village")):
                chosen = item
                break

        qid = chosen.get("id", "")
        if not qid:
            return {}

        entity_res = safe_fetch_json(
            WIKIDATA_API_URL,
            params={
                "action": "wbgetentities",
                "ids": qid,
                "props": "labels|aliases|sitelinks",
                "languages": "en|bn",
                "format": "json",
            },
        )
        if not isinstance(entity_res, dict):
            return {}
        entity = (entity_res.get("entities") or {}).get(qid, {})
        labels = entity.get("labels") or {}
        aliases = entity.get("aliases") or {}
        sitelinks = entity.get("sitelinks") or {}

        alt_names: list[str] = []
        for lang_code in ("en", "bn"):
            for alias_obj in aliases.get(lang_code, []):
                val = alias_obj.get("value")
                if val and val not in alt_names:
                    alt_names.append(val)

        return {
            "wikidata_id": qid,
            "label_en": (labels.get("en") or {}).get("value", ""),
            "label_bn": (labels.get("bn") or {}).get("value", ""),
            "aliases": alt_names[:12],
            "wikipedia_title_en": (sitelinks.get("enwiki") or {}).get("title", ""),
            "wikipedia_title_bn": (sitelinks.get("bnwiki") or {}).get("title", ""),
            "wikidata_url": f"https://www.wikidata.org/wiki/{qid}",
        }
    except Exception as exc:
        logger.warning("Wikidata lookup failed for %s: %s", query, exc)
        return {}


def resolve_location(query: str, force_refresh: bool = False) -> dict[str, Any] | None:
    """Resolve a location dynamically using Nominatim + Wikidata with DB & cache storage."""
    norm = normalize_query(query)
    if not norm:
        return None

    cache_key = f"loc:resolved:{norm}"
    if not force_refresh:
        cached = cache.get(cache_key)
        if cached:
            return cached

        db_obj = ResolvedLocation.objects.filter(query_normalized=norm).first()
        if db_obj:
            payload = _serialize_location_model(db_obj)
            cache.set(cache_key, payload, timeout=86400)
            return payload

    # Run Nominatim and Wikidata concurrently
    with ThreadPoolExecutor(max_workers=2) as pool:
        nom_future = pool.submit(_fetch_nominatim, query, 5)
        wd_future = pool.submit(_fetch_wikidata_entity, query)
        nom_results = nom_future.result()
        wd_info = wd_future.result()

    if not nom_results:
        return None

    # Prefer results in West Bengal / Bangladesh / historical Bengal area
    best = nom_results[0]
    for candidate in nom_results:
        disp = (candidate.get("display_name") or "").lower()
        if "west bengal" in disp or "bangladesh" in disp:
            best = candidate
            break

    address = best.get("address") or {}
    namedetails = best.get("namedetails") or {}
    lat = float(best["lat"])
    lon = float(best["lon"])
    bbox_raw = best.get("boundingbox") or []
    bbox = [float(x) for x in bbox_raw] if len(bbox_raw) == 4 else [lat - 0.05, lat + 0.05, lon - 0.05, lon + 0.05]

    canonical = (
        wd_info.get("label_en")
        or namedetails.get("name:en")
        or best.get("name")
        or query.strip().title()
    )
    bengali_name = wd_info.get("label_bn") or namedetails.get("name:bn") or ""

    alt_names: list[str] = []
    for candidate_name in (
        namedetails.get("old_name"),
        namedetails.get("alt_name"),
        namedetails.get("name:en"),
        namedetails.get("name:bn"),
        *(wd_info.get("aliases") or []),
    ):
        if candidate_name and candidate_name not in alt_names and candidate_name != canonical:
            alt_names.append(candidate_name)

    admin_parts = [
        p
        for p in (
            address.get("state_district") or address.get("county"),
            address.get("state"),
        )
        if p
    ]
    admin_region = ", ".join(admin_parts) or best.get("display_name", "")
    modern_country = address.get("country", "")

    source_urls = [
        f"https://www.openstreetmap.org/{best.get('osm_type', 'node')}/{best.get('osm_id', '')}"
    ]
    if wd_info.get("wikidata_url"):
        source_urls.append(wd_info["wikidata_url"])

    obj, _ = ResolvedLocation.objects.update_or_create(
        query_normalized=norm,
        defaults={
            "canonical_name": canonical,
            "bengali_name": bengali_name,
            "alternative_names": alt_names[:15],
            "latitude": lat,
            "longitude": lon,
            "bounding_box": bbox,
            "administrative_region": admin_region[:255],
            "modern_country": modern_country[:120],
            "wikidata_id": wd_info.get("wikidata_id", ""),
            "wikipedia_title_en": wd_info.get("wikipedia_title_en", ""),
            "wikipedia_title_bn": wd_info.get("wikipedia_title_bn", ""),
            "osm_id": str(best.get("osm_id", "")),
            "osm_type": str(best.get("osm_type", "")),
            "source_urls": source_urls,
        },
    )

    payload = _serialize_location_model(obj)
    cache.set(cache_key, payload, timeout=86400)
    return payload


def suggest_locations(query: str, limit: int = 6) -> list[dict[str, Any]]:
    """Provide live autocomplete location suggestions from Nominatim."""
    norm = normalize_query(query)
    if len(norm) < 2:
        return []
    cache_key = f"loc:suggest:{norm}:{limit}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    results = _fetch_nominatim(query, limit=limit)
    suggestions = []
    for item in results:
        addr = item.get("address") or {}
        suggestions.append(
            {
                "name": item.get("name") or item.get("display_name", "").split(",")[0],
                "display_name": item.get("display_name", ""),
                "latitude": float(item["lat"]),
                "longitude": float(item["lon"]),
                "region": addr.get("state") or addr.get("country") or "",
                "type": item.get("type", "place"),
            }
        )
    cache.set(cache_key, suggestions, timeout=3600)
    return suggestions


def _serialize_location_model(obj: ResolvedLocation) -> dict[str, Any]:
    return {
        "id": obj.id,
        "query_normalized": obj.query_normalized,
        "canonical_name": obj.canonical_name,
        "bengali_name": obj.bengali_name,
        "alternative_names": obj.alternative_names,
        "latitude": obj.latitude,
        "longitude": obj.longitude,
        "bounding_box": obj.bounding_box,
        "administrative_region": obj.administrative_region,
        "modern_country": obj.modern_country,
        "wikidata_id": obj.wikidata_id,
        "wikipedia_title_en": obj.wikipedia_title_en,
        "wikipedia_title_bn": obj.wikipedia_title_bn,
        "osm_id": obj.osm_id,
        "osm_type": obj.osm_type,
        "source_urls": obj.source_urls,
    }
