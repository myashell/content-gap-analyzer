from __future__ import annotations

import base64
import json
import re
from dataclasses import dataclass
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

LINKEDIN_HOSTS = {"www.linkedin.com", "linkedin.com", "lnkd.in"}

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}


@dataclass
class ExtractedPost:
    text: str
    image_bytes: bytes
    image_url: str
    source_url: str
    content_type: str


class LinkedInExtractionError(Exception):
    pass


def validate_linkedin_url(url: str) -> str:
    cleaned = url.strip()
    if not cleaned:
        raise LinkedInExtractionError("URL is required")

    # Normalize scheme before host parsing so bare "www.linkedin.com/..." URLs
    # still yield a hostname (urlparse treats them as path-only otherwise).
    if "://" not in cleaned:
        cleaned = f"https://{cleaned}"

    parsed = urlparse(cleaned)
    host = (parsed.hostname or "").lower()
    if host not in LINKEDIN_HOSTS and not host.endswith(".linkedin.com"):
        raise LinkedInExtractionError("URL must be a LinkedIn post URL")

    return cleaned


def _clean_linkedin_text(text: str) -> str:
    text = text.strip()
    text = re.sub(r"^[^:]+ on LinkedIn:\s*", "", text)
    text = re.sub(r"\s*\|\s*\d+ comments on LinkedIn$", "", text, flags=re.IGNORECASE)
    text = re.sub(r"^View .*'s profile on LinkedIn\.?\s*", "", text)
    return text.strip()


def _image_url_from_value(value: object) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, dict):
        return str(value.get("url") or value.get("@id") or "")
    if isinstance(value, list) and value:
        return _image_url_from_value(value[0])
    return ""


def _extract_from_json_ld(soup: BeautifulSoup) -> tuple[str, str]:
    text = ""
    image_url = ""

    for script in soup.find_all("script", type="application/ld+json"):
        if not script.string:
            continue
        try:
            data = json.loads(script.string)
        except json.JSONDecodeError:
            continue

        items = data if isinstance(data, list) else [data]
        for item in items:
            if not isinstance(item, dict):
                continue
            item_type = item.get("@type", "")
            if item_type not in {"SocialMediaPosting", "Article", "NewsArticle", "DiscussionForumPosting"}:
                continue
            if not text:
                text = str(item.get("articleBody") or item.get("description") or item.get("headline") or "")
            if not image_url:
                image_url = _image_url_from_value(item.get("image"))

    return _clean_linkedin_text(text), image_url


def _extract_from_meta(soup: BeautifulSoup) -> tuple[str, str]:
    text = ""
    image_url = ""

    for prop, key in (("og:description", "text"), ("description", "text"), ("og:title", "text")):
        tag = soup.find("meta", property=prop) or soup.find("meta", attrs={"name": prop})
        if tag and tag.get("content") and not text:
            text = tag["content"]

    for prop in ("og:image", "twitter:image"):
        tag = soup.find("meta", property=prop) or soup.find("meta", attrs={"name": prop})
        if tag and tag.get("content") and not image_url:
            image_url = tag["content"]

    return _clean_linkedin_text(text), image_url


def _extract_from_oembed(url: str, client: httpx.Client) -> tuple[str, str]:
    try:
        response = client.get(
            "https://www.linkedin.com/oembed",
            params={"url": url, "format": "json"},
            headers=HEADERS,
            timeout=15,
        )
        if response.status_code != 200:
            return "", ""
        data = response.json()
        text = _clean_linkedin_text(str(data.get("title") or ""))
        image_url = str(data.get("thumbnail_url") or "")
        return text, image_url
    except (httpx.HTTPError, json.JSONDecodeError):
        return "", ""


def _download_image(image_url: str, client: httpx.Client) -> tuple[bytes, str]:
    response = client.get(image_url, headers=HEADERS, follow_redirects=True, timeout=20)
    response.raise_for_status()
    content_type = response.headers.get("content-type", "image/jpeg").split(";")[0]
    return response.content, content_type


def extract_linkedin_post(url: str) -> ExtractedPost:
    if url.startswith("sample://"):
        return _load_sample_post(url.replace("sample://", ""))

    source_url = validate_linkedin_url(url)

    with httpx.Client(follow_redirects=True) as client:
        try:
            response = client.get(source_url, headers=HEADERS, timeout=20)
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise LinkedInExtractionError(f"Failed to fetch LinkedIn URL: {exc}") from exc

        if "authwall" in str(response.url) or "login" in str(response.url):
            raise LinkedInExtractionError(
                "Could not access this LinkedIn post. Check that the URL is public."
            )

        soup = BeautifulSoup(response.text, "html.parser")
        text, image_url = _extract_from_json_ld(soup)

        if not text or not image_url:
            meta_text, meta_image = _extract_from_meta(soup)
            text = text or meta_text
            image_url = image_url or meta_image

        if not text or not image_url:
            oembed_text, oembed_image = _extract_from_oembed(source_url, client)
            text = text or oembed_text
            image_url = image_url or oembed_image

        if not text:
            raise LinkedInExtractionError(
                "Could not extract post text from this LinkedIn URL."
            )
        if not image_url:
            raise LinkedInExtractionError(
                "Could not extract a post image. Try a LinkedIn post that includes an image."
            )

        try:
            image_bytes, content_type = _download_image(image_url, client)
        except httpx.HTTPError as exc:
            raise LinkedInExtractionError(f"Failed to download post image: {exc}") from exc

        if not image_bytes:
            raise LinkedInExtractionError("Downloaded image was empty.")

        return ExtractedPost(
            text=text,
            image_bytes=image_bytes,
            image_url=image_url,
            source_url=source_url,
            content_type=content_type,
        )


def image_to_data_url(image_bytes: bytes, content_type: str) -> str:
    encoded = base64.b64encode(image_bytes).decode("ascii")
    return f"data:{content_type};base64,{encoded}"


def data_url_to_bytes(data_url: str) -> tuple[bytes, str]:
    cleaned = data_url.strip()
    if not cleaned.startswith("data:") or "," not in cleaned:
        raise LinkedInExtractionError("Post image is missing or invalid.")

    header, encoded = cleaned.split(",", 1)
    content_type = header.removeprefix("data:").split(";", 1)[0] or "image/jpeg"
    try:
        image_bytes = base64.b64decode(encoded)
    except Exception as exc:
        raise LinkedInExtractionError("Post image could not be decoded.") from exc

    if not image_bytes:
        raise LinkedInExtractionError("Post image was empty.")

    return image_bytes, content_type


def _load_sample_post(image_filename: str) -> ExtractedPost:
    from pathlib import Path

    sample_dir = Path(__file__).resolve().parent.parent / "sample_data"
    sample_path = sample_dir / "sample.json"
    data = json.loads(sample_path.read_text())

    for post in data.get("posts", []):
        if post.get("image") != image_filename:
            continue
        image_path = sample_dir / image_filename
        if not image_path.exists():
            raise LinkedInExtractionError(f"Sample image not found: {image_filename}")
        return ExtractedPost(
            text=str(post.get("text", "")),
            image_bytes=image_path.read_bytes(),
            image_url=str(image_path),
            source_url=f"sample://{image_filename}",
            content_type="image/png",
        )

    raise LinkedInExtractionError(f"Sample post not found: {image_filename}")
