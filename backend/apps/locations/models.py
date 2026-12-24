from django.db import models


class ResolvedLocation(models.Model):
    """Dynamically resolved geographical entity cached from Nominatim & Wikidata."""

    query_normalized = models.CharField(max_length=255, unique=True, db_index=True)
    canonical_name = models.CharField(max_length=255)
    bengali_name = models.CharField(max_length=255, blank=True, default="")
    alternative_names = models.JSONField(default=list)
    latitude = models.FloatField()
    longitude = models.FloatField()
    bounding_box = models.JSONField(default=list)  # [south, north, west, east]
    administrative_region = models.CharField(max_length=255, blank=True, default="")
    modern_country = models.CharField(max_length=120, blank=True, default="")
    wikidata_id = models.CharField(max_length=64, blank=True, default="")
    wikipedia_title_en = models.CharField(max_length=255, blank=True, default="")
    wikipedia_title_bn = models.CharField(max_length=255, blank=True, default="")
    osm_id = models.CharField(max_length=64, blank=True, default="")
    osm_type = models.CharField(max_length=32, blank=True, default="")
    source_urls = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"{self.canonical_name} ({self.latitude:.4f}, {self.longitude:.4f})"
