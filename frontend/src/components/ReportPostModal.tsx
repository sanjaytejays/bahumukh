"use client";

import React, { useState } from "react";
import { Check, Flag, Loader2, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { ReportReason } from "@/lib/types";
import { useAuth } from "./AuthProvider";

const REASONS: Array<{ id: ReportReason; label: string }> = [
  { id: "spam", label: "Spam or self-promotion" },
  { id: "harassment", label: "Harassment or abuse" },
  { id: "hate_speech", label: "Hate speech or slurs" },
  { id: "misinformation", label: "Misinformation" },
  { id: "doxxing", label: "Doxxing / private info exposure" },
  { id: "nsfw", label: "Inappropriate / NSFW content" },
  { id: "other", label: "Other concern" },
];

export function ReportPostModal({ postId, postTitle }: { postId: string; postTitle: string }) {
  const { accessToken } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("spam");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.reportPost(postId, { reason, details }, accessToken);
      setDone(true);
      setTimeout(() => {
        setOpen(false);
        setDone(false);
        setDetails("");
      }, 1500);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not submit report.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors hover:border-red-400 hover:text-red-600"
        style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}
      >
        <Flag className="h-3.5 w-3.5" /> Report
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl"
            style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-editorial text-2xl font-medium" style={{ color: "var(--ink)" }}>
                  Report this story
                </h3>
                <p className="mt-1 line-clamp-1 text-xs" style={{ color: "var(--ink-muted)" }}>
                  {postTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 hover:bg-[var(--surface-muted)]"
                aria-label="Close report modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {done ? (
              <div className="py-10 text-center">
                <Check className="mx-auto h-8 w-8 text-emerald-600" />
                <p className="mt-2 text-sm font-medium" style={{ color: "var(--ink)" }}>
                  Report sent to moderators. Thank you.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                    Reason
                  </label>
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value as ReportReason)}
                    className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
                    style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                  >
                    {REASONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                    Additional details (optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Help moderators understand what violates community guidelines..."
                    className="mt-1.5 w-full rounded-xl border p-3 text-sm outline-none"
                    style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                  />
                </div>

                {error && <p className="text-xs text-red-600">{error}</p>}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-full border px-4 py-2 text-xs font-medium"
                    style={{ borderColor: "var(--border)", color: "var(--ink-secondary)" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Submit report
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
