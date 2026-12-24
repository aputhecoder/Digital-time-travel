from celery import shared_task
from apps.research.engine import run_research_pipeline_stream


@shared_task
def prewarm_research_task(query: str, year: int = 1857, language: str = "en") -> str:
    """Background Celery task to pre-warm a historical research session."""
    for event in run_research_pipeline_stream(query=query, year=year, language=language, force_refresh=False):
        if event.get("stage") == "complete":
            return "completed"
        if event.get("stage") == "error":
            return f"error: {event.get('message')}"
    return "done"
