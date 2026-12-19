import math
import re
import secrets
from typing import Optional


_TAG_RE = re.compile(r"<[^>]+>")
_MARKDOWN_STRIP_RE = re.compile(r"[#*`_~>\[\]\(\)!-]+")
_WHITESPACE_RE = re.compile(r"\s+")
_SLUG_RE = re.compile(r"[^a-z0-9]+")


def slugify(text: str, max_length: int = 80) -> str:
    cleaned = _SLUG_RE.sub("-", text.lower()).strip("-")
    if not cleaned:
        cleaned = f"post-{secrets.token_hex(3)}"
    return cleaned[:max_length].strip("-") or f"post-{secrets.token_hex(3)}"


def unique_slug(base_text: str, existing_slugs: set[str]) -> str:
    base = slugify(base_text)
    if base not in existing_slugs:
        return base
    suffix = secrets.token_hex(2)
    candidate = f"{base[:72]}-{suffix}"
    while candidate in existing_slugs:
        suffix = secrets.token_hex(3)
        candidate = f"{base[:70]}-{suffix}"
    return candidate


def strip_to_plain_text(content: str) -> str:
    plain = _TAG_RE.sub(" ", content or "")
    plain = plain.replace("&nbsp;", " ").replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
    plain = _MARKDOWN_STRIP_RE.sub(" ", plain)
    return _WHITESPACE_RE.sub(" ", plain).strip()


def estimate_reading_time(content: str, words_per_minute: int = 210) -> int:
    plain = strip_to_plain_text(content)
    words = [w for w in plain.split() if w]
    return max(1, math.ceil(len(words) / words_per_minute))


def generate_excerpt(content: str, max_chars: int = 190) -> str:
    plain = strip_to_plain_text(content)
    if len(plain) <= max_chars:
        return plain
    truncated = plain[:max_chars].rsplit(" ", 1)[0].rstrip(".,;:")
    return f"{truncated}..."


def normalize_tag_names(tags: Optional[list[str]], max_tags: int = 6) -> list[str]:
    if not tags:
        return []
    seen: set[str] = set()
    result: list[str] = []
    for raw in tags:
        name = _WHITESPACE_RE.sub(" ", raw.strip())
        if not name or len(name) > 32:
            continue
        key = slugify(name, max_length=32)
        if key in seen:
            continue
        seen.add(key)
        result.append(name)
        if len(result) >= max_tags:
            break
    return result
