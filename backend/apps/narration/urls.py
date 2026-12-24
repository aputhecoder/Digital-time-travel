from django.urls import path
from .views import synthesize_narration_view

urlpatterns = [
    path("synthesize/", synthesize_narration_view, name="narration-synthesize"),
]
