import logging
from apps.core.security import safe_fetch_json, sanitize_untrusted_text
from apps.research.providers.base import LandmarkCandidate

logger = logging.getLogger(__name__)
OVERPASS_URL = "https://overpass-api.de/api/interpreter"


def fetch_overpass_landmarks(lat: float, lon: float, radius_m: int = 8000, limit: int = 12) -> list[LandmarkCandidate]:
    """Discover real historical & heritage landmarks near coordinates via OpenStreetMap Overpass."""
    query = f"""
    [out:json][timeout:10];
    (
      node["historic"](around:{radius_m},{lat},{lon});
      way["historic"](around:{radius_m},{lat},{lon});
      node["heritage"](around:{radius_m},{lat},{lon});
      node["tourism"="museum"](around:{radius_m},{lat},{lon});
    );
    out center {limit};
    """
    landmarks: list[LandmarkCandidate] = []
    try:
        data = safe_fetch_json(OVERPASS_URL, params={"data": query}, timeout=10)
        if not isinstance(data, dict):
            return landmarks
        elements = data.get("elements") or []
        seen_names: set[str] = set()
        for el in elements:
            tags = el.get("tags") or {}
            name = sanitize_untrusted_text(tags.get("name:en") or tags.get("name") or "")
            if not name or name.lower() in seen_names:
                continue
            el_lat = el.get("lat") or (el.get("center") or {}).get("lat")
            el_lon = el.get("lon") or (el.get("center") or {}).get("lon")
            if el_lat is None or el_lon is None:
                continue
            seen_names.add(name.lower())
            historic_type = tags.get("historic") or tags.get("tourism") or "heritage"
            desc = sanitize_untrusted_text(tags.get("description") or f"Documented {historic_type} site in OpenStreetMap.")
            landmarks.append(
                LandmarkCandidate(
                    name=name,
                    bengali_name=sanitize_untrusted_text(tags.get("name:bn") or ""),
                    latitude=float(el_lat),
                    longitude=float(el_lon),
                    era=sanitize_untrusted_text(tags.get("start_date") or ""),
                    description=desc,
                    architecture_style=sanitize_untrusted_text(tags.get("architecture") or historic_type),
                    source_url=f"https://www.openstreetmap.org/{el.get('type', 'node')}/{el.get('id', '')}",
                )
            )
            if len(landmarks) >= limit:
                break
    except Exception as exc:
        logger.warning("Overpass landmark query failed: %s", exc)
    return landmarks
