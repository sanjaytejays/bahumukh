"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ImagePlus, Loader2, PenLine, ShieldCheck, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { social } from "@/lib/social";
import type { LanguageCode } from "@/lib/types";
import { LANGUAGES } from "@/lib/languages";
import { useAuth } from "./AuthProvider";
import { getInitials } from "@/lib/utils";

interface ThoughtComposerProps {
  onPosted?: () => void;
  parentId?: string | null;
  placeholder?: string;
  compact?: boolean;
}

export function ThoughtComposer({
  onPosted,
  parentId = null,
  placeholder = "Share a quick thought, observation, or question...",
  compact = false,
}: ThoughtComposerProps) {
  const { user, profile } = useAuth();
  const [content, setContent] = useState("");
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [pseudonym, setPseudonym] = useState("");
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!user) {
    if (compact) return null;
    return (
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border p-5"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div>
          <p className="font-editorial text-lg font-bold" style={{ color: "var(--ink)" }}>
            Join the conversation
          </p>
          <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
            Sign in to post quick Thoughts, share 6-hour Moments, follow writers, or publish long-form Articles.
          </p>
        </div>
        <Link
          href="/login"
          className="rounded-[6px] px-4 py-2 text-xs font-semibold"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
        >
          Sign in
        </Link>
      </div>
    );
  }

  const handleUpload = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const res = await api.uploadImage(file);
      setImageUrl(res.url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setPosting(true);
    setError(null);
    try {
      await social.createThought({
        content,
        language,
        image_url: imageUrl,
        parent_id: parentId,
        is_anonymous: isAnonymous,
        pseudonym: isAnonymous ? pseudonym : null,
      });
      setContent("");
      setImageUrl(null);
      setPseudonym("");
      setIsAnonymous(false);
      onPosted?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not post thought.");
    } finally {
      setPosting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-[10px] border ${compact ? "p-3.5" : "p-5"}`}
      style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    >
      <div className="flex items-start gap-3">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold"
          style={{ backgroundColor: isAnonymous ? "var(--teal-soft)" : "var(--accent-soft)", color: isAnonymous ? "var(--teal-ink)" : "var(--accent-ink)" }}
        >
          {isAnonymous ? (
            <ShieldCheck className="h-4 w-4" />
          ) : profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
          ) : (
            getInitials(profile?.display_name || "U")
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <textarea
            rows={compact ? 2 : 3}
            maxLength={500}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={placeholder}
            className="w-full resize-none bg-transparent text-sm leading-relaxed outline-none"
            style={{ color: "var(--ink)" }}
          />

          {isAnonymous && !compact && (
            <input
              type="text"
              value={pseudonym}
              onChange={(e) => setPseudonym(e.target.value)}
              placeholder="Optional pseudonym"
              maxLength={48}
              className="w-full max-w-xs rounded-[6px] border px-3 py-1.5 text-xs outline-none"
              style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
            />
          )}

          {imageUrl && (
            <div className="relative inline-block">
              <img src={imageUrl} alt="" className="max-h-48 rounded-[8px] border object-cover" style={{ borderColor: "var(--border)" }} />
              <button
                type="button"
                onClick={() => setImageUrl(null)}
                className="absolute right-1.5 top-1.5 rounded-full bg-black/70 p-1 text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5" style={{ borderColor: "var(--border)" }}>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUpload(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-xs hover:bg-[var(--surface-muted)]"
                style={{ color: "var(--ink-secondary)" }}
                title="Attach photo"
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
                Photo
              </button>

              {!compact && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsAnonymous((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-xs transition-colors"
                    style={{
                      backgroundColor: isAnonymous ? "var(--teal-soft)" : "transparent",
                      color: isAnonymous ? "var(--teal-ink)" : "var(--ink-secondary)",
                    }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Pseudonymous
                  </button>

                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                    className="rounded-[6px] border px-2 py-1 text-xs outline-none"
                    style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink-secondary)" }}
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>{l.native}</option>
                    ))}
                  </select>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <span className="tabular-nums text-[11px]" style={{ color: "var(--ink-muted)" }}>
                {content.length}/500
              </span>
              {!compact && (
                <Link
                  href="/write"
                  className="hidden items-center gap-1 rounded-[6px] border px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)] sm:inline-flex"
                  style={{ borderColor: "var(--border)", color: "var(--ink-secondary)" }}
                >
                  <PenLine className="h-3 w-3" /> Article
                </Link>
              )}
              <button
                type="submit"
                disabled={posting || !content.trim()}
                className="inline-flex items-center gap-1.5 rounded-[6px] px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
              >
                {posting && <Loader2 className="h-3 w-3 animate-spin" />}
                {parentId ? "Reply" : "Post Thought"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
