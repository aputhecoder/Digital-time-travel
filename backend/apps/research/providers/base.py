from dataclasses import dataclass, field


@dataclass
class SourceCandidate:
    """Normalized external historical source candidate."""

    title: str
    url: str
    domain: str
    source_category: str  # government_archive, museum_library, gazetteer, encyclopedia, web_search
    excerpt: str
    publication_date: str = ""
    sections: dict[str, str] = field(default_factory=dict)


@dataclass
class PhotoCandidate:
    """Normalized external photograph asset with licensing & attribution."""

    title: str
    image_url: str
    thumb_url: str
    source_url: str
    capture_year: int | None = None
    period_label: str = ""
    photographer_or_archive: str = ""
    license_name: str = ""
    license_url: str = ""
    is_historical: bool = True
    subject_hint: str = ""


@dataclass
class LandmarkCandidate:
    """Normalized landmark with verified coordinates."""

    name: str
    latitude: float
    longitude: float
    source_url: str
    bengali_name: str = ""
    era: str = ""
    description: str = ""
    architecture_style: str = ""
