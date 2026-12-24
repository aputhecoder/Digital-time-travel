from django.db import models
from apps.locations.models import ResolvedLocation


class ResearchSession(models.Model):
    """Cached and persisted dynamic historical research session."""

    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("in_progress", "In Progress"),
        ("completed", "Completed"),
        ("failed", "Failed"),
    ]
    EVIDENCE_CHOICES = [
        ("verified", "Verified"),
        ("approximate", "Approximate"),
        ("insufficient", "Insufficient"),
    ]

    location = models.ForeignKey(ResolvedLocation, on_delete=models.CASCADE, related_name="research_sessions")
    cache_key = models.CharField(max_length=255, unique=True, db_index=True)
    requested_year = models.IntegerField()
    period_start = models.IntegerField()
    period_end = models.IntegerField()
    era_key = models.CharField(max_length=64)
    language = models.CharField(max_length=8, default="en")
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default="pending")
    evidence_status = models.CharField(max_length=24, choices=EVIDENCE_CHOICES, default="approximate")
    result_payload = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"{self.location.canonical_name} ({self.period_start}-{self.period_end}, {self.language})"


class SourceDocument(models.Model):
    """Retrieved external historical source document with provenance."""

    session = models.ForeignKey(ResearchSession, on_delete=models.CASCADE, related_name="sources")
    title = models.CharField(max_length=512)
    url = models.URLField(max_length=1024)
    domain = models.CharField(max_length=255)
    source_category = models.CharField(max_length=64, default="archive")
    publication_date = models.CharField(max_length=64, blank=True, default="")
    excerpt = models.TextField(blank=True, default="")
    retrieved_at = models.DateTimeField(auto_now_add=True)


class HistoricalClaim(models.Model):
    """Individual historical claim linked to supporting source URLs."""

    session = models.ForeignKey(ResearchSession, on_delete=models.CASCADE, related_name="claims")
    section = models.CharField(max_length=64)
    claim_text = models.TextField()
    verification_status = models.CharField(max_length=32, default="single_source")
    source_urls = models.JSONField(default=list)


class TimelineEvent(models.Model):
    """Dynamically discovered historical event for the timeline."""

    session = models.ForeignKey(ResearchSession, on_delete=models.CASCADE, related_name="events")
    year = models.IntegerField(db_index=True)
    date_label = models.CharField(max_length=64)
    title = models.CharField(max_length=512)
    summary = models.TextField()
    category = models.CharField(max_length=64, default="history")
    source_urls = models.JSONField(default=list)


class Landmark(models.Model):
    """Dynamically discovered historical landmark with verified coordinates."""

    session = models.ForeignKey(ResearchSession, on_delete=models.CASCADE, related_name="landmarks")
    name = models.CharField(max_length=255)
    bengali_name = models.CharField(max_length=255, blank=True, default="")
    latitude = models.FloatField()
    longitude = models.FloatField()
    era = models.CharField(max_length=120, blank=True, default="")
    description = models.TextField(blank=True, default="")
    architecture_style = models.CharField(max_length=120, blank=True, default="")
    supports_3d = models.BooleanField(default=False)
    source_urls = models.JSONField(default=list)


class PhotographAsset(models.Model):
    """Dynamically retrieved historical or contemporary photograph with licensing."""

    session = models.ForeignKey(ResearchSession, on_delete=models.CASCADE, related_name="photographs")
    title = models.CharField(max_length=512)
    image_url = models.URLField(max_length=1024)
    thumb_url = models.URLField(max_length=1024, blank=True, default="")
    capture_year = models.IntegerField(null=True, blank=True)
    period_label = models.CharField(max_length=120, blank=True, default="")
    photographer_or_archive = models.CharField(max_length=255, blank=True, default="")
    license_name = models.CharField(max_length=120, blank=True, default="")
    license_url = models.URLField(max_length=1024, blank=True, default="")
    source_url = models.URLField(max_length=1024)
    is_historical = models.BooleanField(default=True)
    pair_group_id = models.CharField(max_length=64, blank=True, default="")
