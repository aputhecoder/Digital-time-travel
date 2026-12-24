from django.urls import path
from .views import historical_context_view, resolve_location_view, suggest_locations_view

urlpatterns = [
    path("resolve/", resolve_location_view, name="location-resolve"),
    path("suggest/", suggest_locations_view, name="location-suggest"),
    path("context/", historical_context_view, name="location-historical-context"),
]
