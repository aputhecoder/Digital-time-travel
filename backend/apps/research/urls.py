from django.urls import path
from .views import (
    cached_journeys_view,
    featured_historical_photos_view,
    research_stream_view,
    research_sync_view,
)

urlpatterns = [
    path("stream/", research_stream_view, name="research-stream"),
    path("query/", research_sync_view, name="research-query"),
    path("featured-photos/", featured_historical_photos_view, name="research-featured-photos"),
    path("cached/", cached_journeys_view, name="research-cached"),
]
