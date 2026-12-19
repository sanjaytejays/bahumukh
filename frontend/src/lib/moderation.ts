export const MAX_PHOTOS_PER_POST = 4;

const BLOCKED_PROFANITY = new Set([
  "fuck", "fucking", "fucker", "shit", "bitch", "asshole", "bastard",
  "motherfucker", "dickhead", "cunt", "whore", "slut", "nigger", "faggot",
  "retard", "chutiya", "madarchod", "bhenchod", "harami", "gandu",
]);

const SPAM_PHRASES = [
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
];

export interface ModerationResult {
  flagged: boolean;
  severe: boolean;
  note: string | null;
}

export function extractContentImageUrls(content: string): Set<string> {
  const urls = new Set<string>();
  const htmlRe = /<img\b[^>]*\bsrc=["']([^"']+)["']/gi;
  const mdRe = /!\[[^\]]*\]\(([^)\s]+)/g;
  let match: RegExpExecArray | null;
  while ((match = htmlRe.exec(content || "")) !== null) {
    if (match[1]) urls.add(match[1].trim());
  }
  while ((match = mdRe.exec(content || "")) !== null) {
    if (match[1]) urls.add(match[1].trim());
  }
  return urls;
}

export function validatePhotoLimit(photoUrls: string[], content: string): string | null {
  const combined = new Set<string>();
  for (const u of photoUrls || []) {
    if (u && u.trim()) combined.add(u.trim());
  }
  for (const u of extractContentImageUrls(content)) combined.add(u);
  if (combined.size > MAX_PHOTOS_PER_POST) {
    return `You can include at most ${MAX_PHOTOS_PER_POST} unique photos total per post (found ${combined.size}).`;
  }
  return null;
}

export function inspectText(...segments: Array<string | null | undefined>): ModerationResult {
  const combined = segments.filter(Boolean).join(" ").trim();
  if (!combined) return { flagged: false, severe: false, note: null };

  const plain = combined.replace(/<[^>]+>/g, " ");
  const lowered = plain.toLowerCase();
  const reasons: string[] = [];
  let severe = false;

  const words = plain.match(/[a-zA-Z0-9']+/g) || [];
  const matchedProfanity = [...new Set(words.map((w) => w.toLowerCase()).filter((w) => BLOCKED_PROFANITY.has(w)))];
  if (matchedProfanity.length > 0) {
    reasons.push(`Profanity detected (${matchedProfanity.slice(0, 3).join(", ")})`);
    if (matchedProfanity.length >= 3) severe = true;
  }

  const matchedSpam = SPAM_PHRASES.find((phrase) => lowered.includes(phrase));
  if (matchedSpam) {
    reasons.push(`Spam phrase detected (${matchedSpam})`);
    severe = true;
  }

  const urls = plain.match(/https?:\/\/\S+/gi) || [];
  if (urls.length > 12) reasons.push(`Excessive external links (${urls.length})`);
  if (/(.)\1{9,}/.test(plain)) reasons.push("Suspicious repeated character flood");

  return {
    flagged: reasons.length > 0,
    severe,
    note: reasons.length ? reasons.join("; ") : null,
  };
}

export function slugify(text: string, maxLength = 80): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (cleaned || `post-${Math.random().toString(36).slice(2, 8)}`).slice(0, maxLength).replace(/-+$/g, "");
}

export function stripHtmlToText(content: string): string {
  return (content || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[#*`_~>\[\]()!-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function generateExcerpt(content: string, maxChars = 190): string {
  const plain = stripHtmlToText(content);
  if (plain.length <= maxChars) return plain;
  return `${plain.slice(0, maxChars).replace(/\s+\S*$/, "").replace(/[.,;:]+$/, "")}...`;
}
