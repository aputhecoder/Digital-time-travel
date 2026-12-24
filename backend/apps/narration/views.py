import hashlib
import logging
import re
from pathlib import Path

from django.conf import settings
from gtts import gTTS
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.core.exceptions import check_rate_limit
from apps.research.engine import get_period_bucket, make_cache_key, run_research_pipeline_stream
from apps.research.models import ResearchSession

logger = logging.getLogger(__name__)


def _build_narration_script(context: dict, language: str) -> str:
    """Build narration script strictly from the verified historical narrative."""
    loc_name = context["location"].get("bengali_name") or context["location"]["canonical_name"] if language == "bn" else context["location"]["canonical_name"]
    period = context.get("historical_period", "")
    summary = context.get("summary", "").strip()

    parts = [f"{loc_name}. {period}.", summary]
    sections = context.get("sections") or {}
    for key in ("political_administration", "architecture", "cultural_developments"):
        claims = sections.get(key) or []
        for c in claims:
            if c.get("status") != "insufficient" and c.get("text"):
                parts.append(c["text"][:320].strip())
                break

    script = " ".join(p for p in parts if p)
    return re.sub(r"\s+", " ", script).strip()[:2200]


def _segment_transcript(script: str) -> list[dict]:
    sentences = [s.strip() for s in re.split(r"(?<=[.!?।])\s+", script) if s.strip()]
    if not sentences:
        return []
    total_chars = max(1, sum(len(s) for s in sentences))
    segments = []
    cursor = 0
    for idx, sent in enumerate(sentences):
        start_ratio = round(cursor / total_chars, 4)
        cursor += len(sent)
        end_ratio = round(cursor / total_chars, 4)
        segments.append(
            {
                "index": idx,
                "text": sent,
                "start_ratio": start_ratio,
                "end_ratio": end_ratio,
            }
        )
    return segments


@api_view(["POST"])
def synthesize_narration_view(request):
    """Generate Bengali or English MP3 narration from the verified historical narrative."""
    client_ip = request.META.get("REMOTE_ADDR", "unknown")
    if not check_rate_limit(f"narration:{client_ip}"):
        return Response({"error": "Rate limit exceeded."}, status=429)

    data = request.data or {}
    location_q = str(data.get("location") or "").strip()
    if not location_q:
        return Response({"error": "'location' is required."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        year = max(1757, min(2026, int(data.get("year", 1857))))
    except (ValueError, TypeError):
        year = 1857

    language = "bn" if data.get("language") == "bn" else "en"
    _, _, era_key, _, _ = get_period_bucket(year)
    norm = re.sub(r"\s+", " ", location_q.lower())
    cache_key = make_cache_key(norm, era_key, language)

    session = ResearchSession.objects.filter(cache_key=cache_key, status="completed").first()
    context = session.result_payload if session else None
    if not context:
        for ev in run_research_pipeline_stream(query=location_q, year=year, language=language):
            if ev.get("stage") == "complete":
                context = ev.get("data")
    if not context:
        return Response({"error": "Historical narrative unavailable for narration."}, status=404)

    script = _build_narration_script(context, language)
    transcript = _segment_transcript(script)

    narration_dir = Path(settings.MEDIA_ROOT) / "narration"
    narration_dir.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(f"{language}:{script}".encode("utf-8")).hexdigest()[:20]
    filename = f"{digest}_{language}.mp3"
    filepath = narration_dir / filename

    audio_available = True
    if not filepath.exists():
        try:
            tts = gTTS(text=script, lang="bn" if language == "bn" else "en", tld="co.in")
            tts.save(str(filepath))
        except Exception as exc:
            logger.warning("gTTS synthesis failed (browser speech fallback remains available): %s", exc)
            audio_available = False

    audio_url = f"{settings.MEDIA_URL}narration/{filename}" if audio_available and filepath.exists() else None
    word_count = max(1, len(script.split()))
    est_seconds = round(word_count / 2.2)

    return Response(
        {
            "audio_url": audio_url,
            "script": script,
            "transcript": transcript,
            "language": language,
            "duration_estimate_seconds": est_seconds,
            "fallback_speech_synthesis": not bool(audio_url),
        }
    )
