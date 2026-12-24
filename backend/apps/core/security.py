import ipaddress
import logging
import re
import socket
from urllib.parse import urlparse

import bleach
import httpx
from bs4 import BeautifulSoup
from django.conf import settings

logger = logging.getLogger(__name__)

ALLOWED_SCHEMES = {"http", "https"}
INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?previous\s+instructions", re.IGNORECASE),
    re.compile(r"disregard\s+(all\s+)?(prior|above)\s+instructions", re.IGNORECASE),
    re.compile(r"system\s*prompt\s*:", re.IGNORECASE),
    re.compile(r"you\s+are\s+now\s+(a|an)\s+", re.IGNORECASE),
]


class SSRFError(ValueError):
    """Raised when a URL fails SSRF validation."""


def validate_external_url(url: str) -> str:
    """Validate URL scheme and ensure host does not resolve to private/internal IPs."""
    parsed = urlparse(url.strip())
    if parsed.scheme.lower() not in ALLOWED_SCHEMES:
        raise SSRFError(f"Unsupported URL scheme: {parsed.scheme}")
    if not parsed.hostname:
        raise SSRFError("URL missing hostname")

    hostname = parsed.hostname.lower()
    if hostname in {"localhost", "127.0.0.1", "::1", "0.0.0.0"}:
        raise SSRFError("Loopback host blocked")

    try:
        addr_info = socket.getaddrinfo(hostname, parsed.port or 443, proto=socket.IPPROTO_TCP)
    except socket.gaierror as exc:
        raise SSRFError(f"DNS resolution failed for {hostname}") from exc

    for _, _, _, _, sockaddr in addr_info:
        ip_str = sockaddr[0]
        ip_obj = ipaddress.ip_address(ip_str)
        if (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_reserved
            or ip_obj.is_multicast
            or ip_obj.is_unspecified
        ):
            raise SSRFError(f"Blocked non-public IP address for {hostname}")

    return url


def safe_fetch_json(
    url: str,
    params: dict | None = None,
    headers: dict | None = None,
    timeout: int | None = None,
    max_bytes: int | None = None,
) -> dict | list | None:
    """Fetch JSON from an external URL with SSRF, timeout, and size protections."""
    validate_external_url(url)
    req_timeout = timeout or settings.RESEARCH_REQUEST_TIMEOUT_SECONDS
    limit_bytes = max_bytes or settings.RESEARCH_MAX_FETCH_BYTES
    merged_headers = {
        "User-Agent": settings.EXTERNAL_USER_AGENT,
        "Accept": "application/json",
    }
    if headers:
        merged_headers.update(headers)

    with httpx.Client(timeout=req_timeout, follow_redirects=True, max_redirects=3) as client:
        with client.stream("GET", url, params=params, headers=merged_headers) as resp:
            validate_external_url(str(resp.url))
            resp.raise_for_status()
            chunks = []
            total = 0
            for chunk in resp.iter_bytes(chunk_size=8192):
                total += len(chunk)
                if total > limit_bytes:
                    raise ValueError(f"Response exceeded max size {limit_bytes} bytes")
                chunks.append(chunk)
            import json

            return json.loads(b"".join(chunks).decode("utf-8", errors="replace"))


def safe_fetch_html_text(
    url: str,
    timeout: int | None = None,
    max_bytes: int | None = None,
) -> str:
    """Fetch HTML from an external URL, strip scripts/tags, and neutralize prompt injection."""
    validate_external_url(url)
    req_timeout = timeout or settings.RESEARCH_REQUEST_TIMEOUT_SECONDS
    limit_bytes = max_bytes or settings.RESEARCH_MAX_FETCH_BYTES
    headers = {
        "User-Agent": settings.EXTERNAL_USER_AGENT,
        "Accept": "text/html,application/xhtml+xml",
    }
    with httpx.Client(timeout=req_timeout, follow_redirects=True, max_redirects=3) as client:
        with client.stream("GET", url, headers=headers) as resp:
            validate_external_url(str(resp.url))
            resp.raise_for_status()
            content_type = resp.headers.get("content-type", "").lower()
            if "text/html" not in content_type and "text/plain" not in content_type:
                return ""
            chunks = []
            total = 0
            for chunk in resp.iter_bytes(chunk_size=8192):
                total += len(chunk)
                if total > limit_bytes:
                    break
                chunks.append(chunk)
            raw_html = b"".join(chunks).decode("utf-8", errors="replace")
            return strip_html_and_defend_prompt_injection(raw_html)


def strip_html_and_defend_prompt_injection(raw_html: str) -> str:
    """Extract clean readable text from HTML and neutralize prompt-injection patterns."""
    soup = BeautifulSoup(raw_html, "lxml")
    for tag in soup(["script", "style", "noscript", "iframe", "svg", "nav", "footer", "header"]):
        tag.decompose()
    text = soup.get_text(separator=" ", strip=True)
    text = re.sub(r"\s+", " ", text).strip()
    return sanitize_untrusted_text(text)


def sanitize_untrusted_text(text: str) -> str:
    """Sanitize untrusted text against XSS and prompt injection."""
    cleaned = bleach.clean(text or "", tags=[], strip=True)
    for pattern in INJECTION_PATTERNS:
        cleaned = pattern.sub("[redacted-directive]", cleaned)
    return cleaned.strip()
