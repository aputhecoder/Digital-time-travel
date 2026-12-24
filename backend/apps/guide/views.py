import json
import logging
import re
from typing import Any, Generator

from django.conf import settings
from django.http import StreamingHttpResponse
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.core.exceptions import check_rate_limit
from apps.core.security import sanitize_untrusted_text
from apps.research.engine import get_period_bucket, make_cache_key, run_research_pipeline_stream
from apps.research.models import ResearchSession

logger = logging.getLogger(__name__)


def _load_research_context(location_query: str, year: int, language: str) -> dict[str, Any] | None:
    _, _, era_key, _, _ = get_period_bucket(year)
    norm = re.sub(r"\s+", " ", location_query.strip().lower())
    cache_key = make_cache_key(norm, era_key, language)
    session = ResearchSession.objects.filter(cache_key=cache_key, status="completed").first()
    if session and session.result_payload:
        return session.result_payload

    for event in run_research_pipeline_stream(query=location_query, year=year, language=language):
        if event.get("stage") == "complete":
            return event.get("data")
    return None


def _answer_grounded(
    question: str,
    context: dict[str, Any],
    language: str,
    audience: str,
) -> tuple[str, list[dict[str, str]]]:
    """Answer a historical question strictly from retrieved research context."""
    sources = context.get("sources") or []
    references = [{"title": s["title"], "url": s["url"]} for s in sources[:5]]

    api_key = getattr(settings, "GEMINI_API_KEY", "")
    if api_key and sources:
        try:
            from google import genai

            client = genai.Client(api_key=api_key)
            evidence_text = f"Location: {context['location']['canonical_name']}\nPeriod: {context['period_start']}-{context['period_end']}\nSummary: {context.get('summary', '')}\n"
            for sec_key, claims in (context.get("sections") or {}).items():
                for c in claims:
                    if c.get("status") != "insufficient":
                        evidence_text += f"\n[{sec_key}] {c.get('text', '')}"
            for ev in (context.get("events") or [])[:8]:
                evidence_text += f"\n[Event {ev['year']}] {ev['summary']}"

            tone = (
                "Explain simply and engagingly for a school student."
                if audience == "student"
                else "Explain clearly like a knowledgeable museum historian."
            )
            lang_req = "Answer in Bengali (বাংলা)." if language == "bn" else "Answer in English."
            prompt = f"""{lang_req} {tone}
Answer the visitor's question ONLY using the verified historical evidence below.
If the evidence does not contain the answer, state honestly what is documented and what is missing. Never invent facts.

EVIDENCE:
{evidence_text[:6500]}

VISITOR QUESTION: {sanitize_untrusted_text(question)}
"""
            resp = client.models.generate_content(
                model=getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash"),
                contents=prompt,
            )
            if resp.text:
                return resp.text.strip(), references
        except Exception as exc:
            logger.warning("Gemini guide fallback triggered: %s", exc)

    # Deterministic evidence-matched fallback
    q_words = {w.lower() for w in re.findall(r"\w{3,}", question)}
    matched_snippets: list[str] = []
    matched_urls: set[str] = set()

    for sec_key, claims in (context.get("sections") or {}).items():
        for c in claims:
            if c.get("status") == "insufficient":
                continue
            text = c.get("text", "")
            score = sum(1 for w in q_words if w in text.lower()) + (2 if sec_key.replace("_", " ") in question.lower() else 0)
            if score > 0:
                matched_snippets.append(text[:450])
                for u in c.get("source_urls") or []:
                    matched_urls.add(u)

    if not matched_snippets and context.get("summary"):
        matched_snippets.append(context["summary"])

    if not matched_snippets:
        no_ev = (
            "The retrieved historical archives for this period do not contain enough verified details to answer that specific question."
            if language == "en"
            else "এই সময়কালের সংগৃহীত ঐতিহাসিক নথিতে এই প্রশ্নের নির্দিষ্ট উত্তর দেওয়ার মতো পর্যাপ্ত তথ্য পাওয়া যায়নি।"
        )
        return no_ev, references

    filtered_refs = [r for r in references if not matched_urls or r["url"] in matched_urls] or references
    answer = " ".join(matched_snippets[:2])
    return answer, filtered_refs


@api_view(["POST"])
def ask_guide_view(request):
    """Answer visitor questions using retrieved historical evidence, with optional SSE streaming."""
    client_ip = request.META.get("REMOTE_ADDR", "unknown")
    if not check_rate_limit(f"guide:{client_ip}"):
        return Response({"error": "Rate limit exceeded."}, status=429)

    data = request.data or {}
    question = sanitize_untrusted_text(str(data.get("question") or "")).strip()
    location_q = sanitize_untrusted_text(str(data.get("location") or "")).strip()
    if not question or not location_q:
        return Response(
            {"error": "Both 'question' and 'location' are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        year = max(1757, min(2026, int(data.get("year", 1857))))
    except (ValueError, TypeError):
        year = 1857

    language = "bn" if data.get("language") == "bn" else "en"
    audience = "student" if data.get("audience") == "student" else "general"
    stream_mode = request.query_params.get("stream") == "true"

    context = _load_research_context(location_q, year, language)
    if not context:
        return Response({"error": "Could not load historical context for this location."}, status=404)

    answer_text, references = _answer_grounded(question, context, language, audience)

    if not stream_mode:
        return Response(
            {
                "answer": answer_text,
                "references": references,
                "language": language,
                "period": f"{context['period_start']}–{context['period_end']}",
            }
        )

    def sse_gen() -> Generator[str, None, None]:
        words = answer_text.split(" ")
        chunk_size = 6
        for i in range(0, len(words), chunk_size):
            chunk = " ".join(words[i : i + chunk_size]) + " "
            yield f"event: token\ndata: {json.dumps({'token': chunk}, ensure_ascii=False)}\n\n"
        yield f"event: done\ndata: {json.dumps({'answer': answer_text, 'references': references}, ensure_ascii=False)}\n\n"

    resp = StreamingHttpResponse(sse_gen(), content_type="text/event-stream")
    resp["Cache-Control"] = "no-cache"
    return resp
