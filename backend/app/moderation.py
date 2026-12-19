"""Basic profanity, spam heuristics, and strict combined 4-photo cap enforcement for Bahumukh."""

from dataclasses import dataclass
import re

_IMG_TAG_RE = re.compile(r'<img\b[^>]*\bsrc=["\']([^"\']+)["\']', re.IGNORECASE)
_MD_IMG_RE = re.compile(r"!\[[^\]]*\]\(([^)\s]+)")
_URL_RE = re.compile(r"https?://\S+", re.IGNORECASE)
_REPEAT_CHAR_RE = re.compile(r"(.)\1{9,}")

_BLOCKED_PROFANITY = {
    "fuck", "fucking", "fucker", "shit", "bitch", "asshole", "bastard",
    "motherfucker", "dickhead", "cunt", "whore", "slut", "nigger", "faggot",
    "retard", "chutiya", "madarchod", "bhenchod", "harami", "gandu",
}

_SPAM_PHRASES = (
    "buy cheap crypto",
    "guaranteed 100x return",
    "click here to claim free",
    "whatsapp me for loans",
    "earn $5000 a day",
    "casino bonus code",
    "free followers instantly",
    "dm for promotion",
    "telegram pump group",
    "viagra online",
)

_WORD_RE = re.compile(r"[a-zA-Z0-9']+")
MAX_PHOTOS_PER_POST = 4


@dataclass
class ModerationResult:
    flagged: bool
    severe: bool
    reasons: list[str]

    @property
    def note(self) -> str | None:
        return "; ".join(self.reasons) if self.reasons else None


def extract_content_image_urls(content: str) -> set[str]:
    urls: set[str] = set()
    for m in _IMG_TAG_RE.finditer(content or ""):
        urls.add(m.group(1).strip())
    for m in _MD_IMG_RE.finditer(content or ""):
        urls.add(m.group(1).strip())
    return urls


def validate_photo_limit(photo_urls: list[str], content: str) -> tuple[bool, str | None]:
    """Enforce a strict combined cap of 4 unique photos across gallery and inline content."""
    combined = {u.strip() for u in (photo_urls or []) if u and u.strip()}
    combined.update(extract_content_image_urls(content))
    if len(combined) > MAX_PHOTOS_PER_POST:
        return (
            False,
            f"You can include at most {MAX_PHOTOS_PER_POST} unique photos total per post (found {len(combined)}).",
        )
    return True, None


def inspect_text(*segments: str | None) -> ModerationResult:
    combined = " ".join(s for s in segments if s).strip()
    if not combined:
        return ModerationResult(flagged=False, severe=False, reasons=[])

    plain = re.sub(r"<[^>]+>", " ", combined)
    lowered = plain.lower()
    reasons: list[str] = []
    severe = False

    words = {w.lower() for w in _WORD_RE.findall(plain)}
    matched_profanity = sorted(words & _BLOCKED_PROFANITY)
    if matched_profanity:
        reasons.append(f"Profanity detected ({', '.join(matched_profanity[:3])})")
        if len(matched_profanity) >= 3:
            severe = True

    matched_spam = [phrase for phrase in _SPAM_PHRASES if phrase in lowered]
    if matched_spam:
        reasons.append(f"Spam phrase detected ({matched_spam[0]})")
        severe = True

    url_count = len(_URL_RE.findall(plain))
    if url_count > 12:
        reasons.append(f"Excessive external links ({url_count})")

    if _REPEAT_CHAR_RE.search(plain):
        reasons.append("Suspicious repeated character flood")

    alpha_chars = [c for c in plain if c.isalpha()]
    if len(alpha_chars) >= 60:
        upper_ratio = sum(1 for c in alpha_chars if c.isupper()) / len(alpha_chars)
        if upper_ratio > 0.85:
            reasons.append("Excessive uppercase text")

    return ModerationResult(flagged=bool(reasons), severe=severe, reasons=reasons)
