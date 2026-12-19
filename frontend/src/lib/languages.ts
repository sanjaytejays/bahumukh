import type { LanguageCode } from "./types";

export const LANGUAGES: Array<{ code: LanguageCode; label: string; native: string }> = [
  { code: "en", label: "English", native: "English" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "kn", label: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ta", label: "Tamil", native: "தமிழ்" },
  { code: "mr", label: "Marathi", native: "मराठी" },
  { code: "bn", label: "Bengali", native: "বাংলা" },
];

export const VERIFIED_ROLE_BADGES = [
  "Verified Engineer",
  "Verified Founder",
  "Verified Doctor",
  "Verified Product Manager",
  "Verified Civil Services Aspirant",
  "Verified Researcher",
  "Verified Finance Professional",
  "Verified Employee",
];

export function getLanguageLabel(code: string | undefined | null): string {
  const match = LANGUAGES.find((l) => l.code === code);
  return match ? `${match.native}` : "English";
}
