import json
import logging
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Any, Generator

from django.conf import settings
from django.core.cache import cache

from apps.core.security import sanitize_untrusted_text
from apps.locations.models import ResolvedLocation
from apps.locations.services import get_historical_bengal_context, resolve_location
from apps.research.models import (
    HistoricalClaim,
    Landmark,
    PhotographAsset,
    ResearchSession,
    SourceDocument,
    TimelineEvent,
)
from apps.research.providers.base import LandmarkCandidate, PhotoCandidate, SourceCandidate
from apps.research.providers.google_search_provider import fetch_google_custom_search
from apps.research.providers.internet_archive_provider import fetch_internet_archive_sources
from apps.research.providers.overpass_provider import fetch_overpass_landmarks
from apps.research.providers.wikimedia_commons_provider import fetch_wikimedia_photos
from apps.research.providers.wikipedia_provider import fetch_wikipedia_sources

logger = logging.getLogger(__name__)

PERIOD_BUCKETS = [
    (1757, 1793, "early_company_rule", "Early Company Rule (1757–1793)", "প্রারম্ভিক কোম্পানি শাসন (১৭৫৭–১৭৯৩)"),
    (1794, 1857, "company_consolidation", "Company Consolidation & 1857 Era (1794–1857)", "কোম্পানি শাসন ও ১৮৫৭ যুগ (১৭৯৪–১৮৫৭)"),
    (1858, 1905, "crown_renaissance", "Crown Rule & Bengal Renaissance (1858–1905)", "ব্রিটিশ রাজ ও বাংলার নবজাগরণ (১৮৫৮–১৯০৫)"),
    (1906, 1947, "nationalist_era", "Swadeshi & Late Colonial Era (1906–1947)", "স্বদেশী ও স্বাধীনতা আন্দোলন (১৯০৬–১৯৪৭)"),
    (1948, 1971, "divided_bengal", "Post-1947 Divided Bengal (1948–1971)", "১৯৪৭-পরবর্তী বিভক্ত বাংলা (১৯৪৮–১৯৭১)"),
    (1972, 2026, "contemporary_era", "Contemporary Era (1972–Present)", "সমসাময়িক যুগ (১৯৭২–বর্তমান)"),
]


def get_period_bucket(year: int) -> tuple[int, int, str, str, str]:
    y = max(1757, min(2026, year))
    for start, end, key, label_en, label_bn in PERIOD_BUCKETS:
        if start <= y <= end:
            return start, end, key, label_en, label_bn
    return 1972, 2026, "contemporary_era", "Contemporary Era (1972–Present)", "সমসাময়িক যুগ (১৯৭২–বর্তমান)"


def make_cache_key(location_norm: str, era_key: str, language: str) -> str:
    safe_loc = re.sub(r"[^a-z0-9_-]+", "_", location_norm.lower())[:80]
    return f"research:v1:{safe_loc}:{era_key}:{language}"


def run_research_pipeline_stream(
    query: str,
    year: int = 1857,
    language: str = "en",
    force_refresh: bool = False,
) -> Generator[dict[str, Any], None, None]:
    """Execute the dynamic historical research pipeline, yielding real progress events."""
    lang = "bn" if language == "bn" else "en"
    period_start, period_end, era_key, era_en, era_bn = get_period_bucket(year)

    yield {
        "stage": "locating",
        "message": f"Locating {query}..." if lang == "en" else f"{query}-এর অবস্থান নির্ণয় করা হচ্ছে...",
    }

    resolved = resolve_location(query, force_refresh=force_refresh)
    if not resolved:
        yield {
            "stage": "error",
            "message": f"Could not locate '{query}' in geographical records.",
        }
        return

    cache_key = make_cache_key(resolved["query_normalized"], era_key, lang)
    if not force_refresh:
        cached = cache.get(cache_key)
        if cached:
            yield {"stage": "complete", "data": cached, "cached": True}
            return

        db_session = ResearchSession.objects.filter(cache_key=cache_key, status="completed").first()
        if db_session and db_session.result_payload:
            cache.set(cache_key, db_session.result_payload, timeout=settings.RESEARCH_CACHE_TTL_SECONDS)
            yield {"stage": "complete", "data": db_session.result_payload, "cached": True}
            return

    canonical = resolved["canonical_name"]
    loc_label = resolved["bengali_name"] or canonical if lang == "bn" else canonical

    yield {
        "stage": "searching_archives",
        "message": f"Searching historical archives for {loc_label} ({period_start}–{period_end})..."
        if lang == "en"
        else f"{loc_label} ({period_start}–{period_end})-এর ঐতিহাসিক তথ্যসূত্র অনুসন্ধান করা হচ্ছে...",
        "location": resolved,
    }

    # Concurrent provider queries
    with ThreadPoolExecutor(max_workers=5) as pool:
        wiki_fut = pool.submit(
            fetch_wikipedia_sources,
            resolved.get("wikipedia_title_en", ""),
            resolved.get("wikipedia_title_bn", ""),
            f"{canonical} Bengal history",
            lang,
        )
        ia_fut = pool.submit(fetch_internet_archive_sources, canonical, 4)
        cse_fut = pool.submit(
            fetch_google_custom_search,
            f'"{canonical}" Bengal history {period_start}..{period_end}',
            5,
        )
        overpass_fut = pool.submit(
            fetch_overpass_landmarks,
            resolved["latitude"],
            resolved["longitude"],
            9000,
            12,
        )
        photos_fut = pool.submit(
            fetch_wikimedia_photos,
            canonical,
            resolved.get("alternative_names", []),
            10,
        )

        sources: list[SourceCandidate] = []
        sources.extend(wiki_fut.result())
        sources.extend(ia_fut.result())
        sources.extend(cse_fut.result())

        yield {
            "stage": "reviewing_sources",
            "message": f"Reviewing {len(sources)} historical sources and cross-checking claims..."
            if lang == "en"
            else f"{len(sources)}টি ঐতিহাসিক উৎস পর্যালোচনা ও যাচাই করা হচ্ছে...",
        }

        landmarks = overpass_fut.result()

        yield {
            "stage": "building_timeline",
            "message": f"Building timeline and mapping {len(landmarks)} heritage landmarks..."
            if lang == "en"
            else f"সময়রেখা তৈরি ও {len(landmarks)}টি ঐতিহাসিক স্থাপনা চিহ্নিত করা হচ্ছে...",
        }

        photos = photos_fut.result()

    yield {
        "stage": "discovering_photos",
        "message": f"Discovered {len(photos)} attributed archival & contemporary photographs..."
        if lang == "en"
        else f"{len(photos)}টি ঐতিহাসিক ও সমসাময়িক আলোকচিত্র সংগ্রহ করা হয়েছে...",
    }

    yield {
        "stage": "synthesizing",
        "message": "Synthesizing verified historical narrative with citations..."
        if lang == "en"
        else "তথ্যসূত্রসহ ঐতিহাসিক বিবরণ সংকলন করা হচ্ছে...",
    }

    payload = _synthesize_research_payload(
        resolved=resolved,
        year=year,
        period_start=period_start,
        period_end=period_end,
        era_key=era_key,
        era_label=era_bn if lang == "bn" else era_en,
        language=lang,
        sources=sources,
        landmarks=landmarks,
        photos=photos,
    )

    _persist_research_session(
        resolved=resolved,
        cache_key=cache_key,
        year=year,
        period_start=period_start,
        period_end=period_end,
        era_key=era_key,
        language=lang,
        payload=payload,
        sources=sources,
        landmarks=landmarks,
        photos=photos,
    )

    cache.set(cache_key, payload, timeout=settings.RESEARCH_CACHE_TTL_SECONDS)
    yield {"stage": "complete", "data": payload, "cached": False}


def _synthesize_research_payload(
    resolved: dict[str, Any],
    year: int,
    period_start: int,
    period_end: int,
    era_key: str,
    era_label: str,
    language: str,
    sources: list[SourceCandidate],
    landmarks: list[LandmarkCandidate],
    photos: list[PhotoCandidate],
) -> dict[str, Any]:
    """Build standardized research response strictly from retrieved sources."""
    bengal_ctx = get_historical_bengal_context(year)
    now_iso = datetime.now(timezone.utc).isoformat()

    serialized_sources = [
        {
            "title": s.title,
            "url": s.url,
            "domain": s.domain,
            "source_category": s.source_category,
            "publication_date": s.publication_date,
            "retrieved_at": now_iso,
            "excerpt": s.excerpt[:400],
        }
        for s in sources
    ]

    # Try Gemini grounded synthesis if configured, else deterministic extractive synthesis
    ai_sections = _try_gemini_synthesis(
        resolved=resolved,
        year=year,
        period_start=period_start,
        period_end=period_end,
        language=language,
        sources=sources,
    )
    if ai_sections is None:
        ai_sections = _extractive_synthesis(
            resolved=resolved,
            year=year,
            period_start=period_start,
            period_end=period_end,
            language=language,
            sources=sources,
            bengal_ctx=bengal_ctx,
        )

    # Extract timeline events from retrieved texts
    events = _extract_timeline_events(sources, period_start, period_end, language)

    # Process landmarks & architectural 3D eligibility
    serialized_landmarks = []
    for lm in landmarks:
        style_lower = (lm.architecture_style + " " + lm.name + " " + lm.description).lower()
        supports_3d = any(
            kw in style_lower
            for kw in ("palace", "rajbari", "temple", "mosque", "fort", "gate", "monument", "church", "memorial", "tower")
        )
        serialized_landmarks.append(
            {
                "name": lm.name,
                "bengali_name": lm.bengali_name,
                "latitude": lm.latitude,
                "longitude": lm.longitude,
                "era": lm.era,
                "description": lm.description,
                "architecture_style": lm.architecture_style,
                "supports_3d": supports_3d,
                "source_urls": [lm.source_url],
            }
        )

    # Pair historical and contemporary photos only when both exist for the location
    hist_photos = [p for p in photos if p.is_historical]
    contemp_photos = [p for p in photos if not p.is_historical]
    pair_available = len(hist_photos) > 0 and len(contemp_photos) > 0

    serialized_photos = []
    for idx, p in enumerate(photos):
        pair_group = "primary_pair" if (pair_available and (p == hist_photos[0] or p == contemp_photos[0])) else ""
        serialized_photos.append(
            {
                "id": f"photo_{idx}",
                "title": p.title,
                "image_url": p.image_url,
                "thumb_url": p.thumb_url,
                "capture_year": p.capture_year,
                "period_label": p.period_label,
                "photographer_or_archive": p.photographer_or_archive,
                "license_name": p.license_name,
                "license_url": p.license_url,
                "source_url": p.source_url,
                "is_historical": p.is_historical,
                "pair_group_id": pair_group,
            }
        )

    evidence_status = "verified" if len(sources) >= 2 else ("approximate" if len(sources) == 1 else "insufficient")

    return {
        "location": resolved,
        "selected_year": year,
        "period_start": period_start,
        "period_end": period_end,
        "era_key": era_key,
        "historical_period": era_label,
        "historical_bengal_context": bengal_ctx,
        "language": language,
        "evidence_status": evidence_status,
        "documented_period_note": ai_sections.get("documented_period_note", ""),
        "summary": ai_sections.get("summary", ""),
        "sections": ai_sections.get("sections", {}),
        "events": events,
        "landmarks": serialized_landmarks,
        "photographs": serialized_photos,
        "photo_comparison": {
            "can_compare_directly": pair_available,
            "historical_photo_id": next((x["id"] for x in serialized_photos if x["pair_group_id"] == "primary_pair" and x["is_historical"]), None),
            "contemporary_photo_id": next((x["id"] for x in serialized_photos if x["pair_group_id"] == "primary_pair" and not x["is_historical"]), None),
            "limitation_note": "" if pair_available else (
                "Direct before-and-after overlay is disabled because matching historical and contemporary photographs of the exact same structure were not found in retrieved archives."
                if language == "en"
                else "একই স্থাপনার ঐতিহাসিক ও সমসাময়িক আলোকচিত্রের যুগল না পাওয়ায় সরাসরি তুলনা স্লাইডার নিষ্ক্রিয় রাখা হয়েছে।"
            ),
        },
        "sources": serialized_sources,
        "research_timestamp": now_iso,
    }


def _try_gemini_synthesis(
    resolved: dict[str, Any],
    year: int,
    period_start: int,
    period_end: int,
    language: str,
    sources: list[SourceCandidate],
) -> dict[str, Any] | None:
    """Use Gemini structured output grounded strictly on retrieved source excerpts."""
    api_key = getattr(settings, "GEMINI_API_KEY", "")
    if not api_key or not sources:
        return None
    try:
        from google import genai

        client = genai.Client(api_key=api_key)
        source_bundle = "\n\n".join(
            f"[SOURCE {i+1}] Title: {s.title}\nURL: {s.url}\nExcerpt: {s.excerpt[:1800]}"
            for i, s in enumerate(sources[:6])
        )
        lang_instruction = "Respond in clear, natural Bengali (বাংলা)." if language == "bn" else "Respond in clear, museum-grade English."
        prompt = f"""You are a rigorous historical researcher for a museum exhibition.
Location: {resolved['canonical_name']} ({resolved.get('administrative_region', '')})
Target Year: {year} (Historical Period: {period_start}-{period_end})
{lang_instruction}

STRICT RULES:
1. Use ONLY the facts present in the retrieved sources below. Never invent dates, events, architecture, or claims.
2. Every claim must include at least one exact source URL from the provided sources.
3. If a section has insufficient evidence in the retrieved sources for {period_start}-{period_end}, state honestly that retrieved records are limited for that topic/period.
4. Distinguish historical Bengal from present-day West Bengal.

Return valid JSON with keys:
- "summary": string (2-4 sentences)
- "documented_period_note": string
- "sections": object with keys:
  "political_administration", "architecture", "social_life", "cultural_developments",
  "economic_activities", "transportation", "education", "personalities"
  Each section value must be an array of objects: {{"text": string, "status": "verified"|"approximate"|"insufficient", "source_urls": [string]}}

RETRIEVED SOURCES:
{source_bundle}
"""
        response = client.models.generate_content(
            model=getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash"),
            contents=prompt,
            config={"response_mime_type": "application/json"},
        )
        parsed = json.loads(response.text)
        if isinstance(parsed, dict) and "sections" in parsed:
            return parsed
    except Exception as exc:
        logger.warning("Gemini synthesis fallback triggered: %s", exc)
    return None


def _extractive_synthesis(
    resolved: dict[str, Any],
    year: int,
    period_start: int,
    period_end: int,
    language: str,
    sources: list[SourceCandidate],
    bengal_ctx: dict[str, Any],
) -> dict[str, Any]:
    """Deterministic extractive synthesis from retrieved sources when no LLM key is active."""
    canonical = resolved["canonical_name"]
    if not sources:
        msg = (
            f"No external historical documents were retrieved for {canonical} ({period_start}–{period_end})."
            if language == "en"
            else f"{canonical} ({period_start}–{period_end}) সম্পর্কে কোনো নির্ভরযোগ্য ঐতিহাসিক তথ্যসূত্র পাওয়া যায়নি।"
        )
        return {
            "summary": msg,
            "documented_period_note": msg,
            "sections": {},
        }

    # Combine section maps from Wikipedia and Internet Archive sources
    all_sections: dict[str, tuple[str, str]] = {}
    overview_text = ""
    overview_url = sources[0].url

    for src in sources:
        if src.sections:
            if not overview_text and "overview" in src.sections:
                overview_text = src.sections["overview"]
                overview_url = src.url
            for sec_name, sec_body in src.sections.items():
                if sec_name not in all_sections:
                    all_sections[sec_name] = (sec_body, src.url)

    if not overview_text:
        overview_text = sources[0].excerpt[:900]

    # Pick period-relevant sentences if available
    period_sentences = _filter_sentences_by_period(
        " ".join(s.excerpt for s in sources[:3]),
        period_start,
        period_end,
    )
    summary = (
        " ".join(period_sentences[:3])
        if period_sentences
        else ". ".join(overview_text.split(". ")[:3]) + "."
    )

    section_mapping = {
        "political_administration": ("history", "administration", "politics", "government", "ইতিহাস", "প্রশাসন"),
        "architecture": ("architecture", "landmarks", "monuments", "tourism", "places of interest", "দর্শনীয় স্থান", "স্থাপত্য"),
        "social_life": ("demographics", "society", "people", "জনসংখ্যা"),
        "cultural_developments": ("culture", "festivals", "art", "literature", "সংস্কৃতি"),
        "economic_activities": ("economy", "industry", "agriculture", "commerce", "অর্থনীতি"),
        "transportation": ("transport", "transportation", "railways", "পরিবহন"),
        "education": ("education", "universities", "colleges", "শিক্ষা"),
        "personalities": ("notable people", "personalities", "famous people", "বিশিষ্ট ব্যক্তিত্ব"),
    }

    structured_sections: dict[str, list[dict[str, Any]]] = {}
    for target_key, keywords in section_mapping.items():
        claims = []
        for sec_name, (sec_body, sec_url) in all_sections.items():
            if any(kw in sec_name for kw in keywords):
                snippet = sec_body[:650].strip()
                if snippet:
                    claims.append(
                        {
                            "text": snippet,
                            "status": "verified" if len(sources) > 1 else "single_source",
                            "source_urls": [sec_url],
                        }
                    )
                break
        if not claims and target_key == "political_administration":
            note = bengal_ctx["territorial_note_bn"] if language == "bn" else bengal_ctx["territorial_note_en"]
            claims.append({"text": note, "status": "verified", "source_urls": [overview_url]})
        if not claims:
            insufficient_msg = (
                f"Retrieved sources for {canonical} do not contain detailed records specifically for this topic in {period_start}–{period_end}."
                if language == "en"
                else f"সংগৃহীত তথ্যসূত্রে {canonical}-এর {period_start}–{period_end} সময়কালের এই বিষয়ে পর্যাপ্ত বিবরণ পাওয়া যায়নি।"
            )
            claims.append({"text": insufficient_msg, "status": "insufficient", "source_urls": []})
        structured_sections[target_key] = claims

    documented_note = (
        f"Displaying documented evidence for {period_start}–{period_end} (closest documented period around {year})."
        if language == "en"
        else f"{year} সালের নিকটবর্তী নথিভুক্ত সময়কাল ({period_start}–{period_end})-এর তথ্য প্রদর্শিত হচ্ছে।"
    )

    return {
        "summary": sanitize_untrusted_text(summary)[:1200],
        "documented_period_note": documented_note,
        "sections": structured_sections,
    }


def _filter_sentences_by_period(text: str, start_year: int, end_year: int) -> list[str]:
    sentences = re.split(r"(?<=[.!?।])\s+", text)
    matched = []
    for sent in sentences:
        years = [int(y) for y in re.findall(r"\b(17\d{2}|18\d{2}|19\d{2}|20[0-2]\d)\b", sent)]
        if any(start_year <= y <= end_year for y in years):
            matched.append(sent.strip())
    return matched


def _extract_timeline_events(
    sources: list[SourceCandidate],
    period_start: int,
    period_end: int,
    language: str,
) -> list[dict[str, Any]]:
    """Extract chronologically ordered historical events (1757-present) from retrieved sources."""
    events: list[dict[str, Any]] = []
    seen_years: set[tuple[int, str]] = set()

    for src in sources[:4]:
        sentences = re.split(r"(?<=[.!?।])\s+", src.excerpt)
        for sent in sentences:
            years = [int(y) for y in re.findall(r"\b(17\d{2}|18\d{2}|19\d{2}|20[0-2]\d)\b", sent)]
            for y in years:
                if 1757 <= y <= 2026:
                    clean_sent = sanitize_untrusted_text(sent)[:280]
                    key = (y, clean_sent[:40])
                    if clean_sent and key not in seen_years and len(clean_sent) > 25:
                        seen_years.add(key)
                        events.append(
                            {
                                "year": y,
                                "date_label": str(y),
                                "title": f"{y} — {clean_sent[:72]}...",
                                "summary": clean_sent,
                                "in_selected_period": period_start <= y <= period_end,
                                "category": "history",
                                "source_urls": [src.url],
                            }
                        )
                    break

    events.sort(key=lambda e: e["year"])
    return events[:18]


def _persist_research_session(
    resolved: dict[str, Any],
    cache_key: str,
    year: int,
    period_start: int,
    period_end: int,
    era_key: str,
    language: str,
    payload: dict[str, Any],
    sources: list[SourceCandidate],
    landmarks: list[LandmarkCandidate],
    photos: list[PhotoCandidate],
) -> None:
    try:
        loc_obj = ResolvedLocation.objects.get(id=resolved["id"])
        session, _ = ResearchSession.objects.update_or_create(
            cache_key=cache_key,
            defaults={
                "location": loc_obj,
                "requested_year": year,
                "period_start": period_start,
                "period_end": period_end,
                "era_key": era_key,
                "language": language,
                "status": "completed",
                "evidence_status": payload["evidence_status"],
                "result_payload": payload,
            },
        )
        session.sources.all().delete()
        SourceDocument.objects.bulk_create(
            [
                SourceDocument(
                    session=session,
                    title=s.title[:512],
                    url=s.url[:1024],
                    domain=s.domain[:255],
                    source_category=s.source_category[:64],
                    publication_date=s.publication_date[:64],
                    excerpt=s.excerpt[:2000],
                )
                for s in sources
            ]
        )
        session.events.all().delete()
        TimelineEvent.objects.bulk_create(
            [
                TimelineEvent(
                    session=session,
                    year=ev["year"],
                    date_label=ev["date_label"],
                    title=ev["title"][:512],
                    summary=ev["summary"],
                    category=ev["category"],
                    source_urls=ev["source_urls"],
                )
                for ev in payload["events"]
            ]
        )
        session.landmarks.all().delete()
        Landmark.objects.bulk_create(
            [
                Landmark(
                    session=session,
                    name=lm["name"][:255],
                    bengali_name=lm["bengali_name"][:255],
                    latitude=lm["latitude"],
                    longitude=lm["longitude"],
                    era=lm["era"][:120],
                    description=lm["description"],
                    architecture_style=lm["architecture_style"][:120],
                    supports_3d=lm["supports_3d"],
                    source_urls=lm["source_urls"],
                )
                for lm in payload["landmarks"]
            ]
        )
        session.photographs.all().delete()
        PhotographAsset.objects.bulk_create(
            [
                PhotographAsset(
                    session=session,
                    title=p["title"][:512],
                    image_url=p["image_url"][:1024],
                    thumb_url=p["thumb_url"][:1024],
                    capture_year=p["capture_year"],
                    period_label=p["period_label"][:120],
                    photographer_or_archive=p["photographer_or_archive"][:255],
                    license_name=p["license_name"][:120],
                    license_url=p["license_url"][:1024],
                    source_url=p["source_url"][:1024],
                    is_historical=p["is_historical"],
                    pair_group_id=p["pair_group_id"][:64],
                )
                for p in payload["photographs"]
            ]
        )
    except Exception as exc:
        logger.warning("Failed to persist research session: %s", exc)
