"use client";

import React, { useState } from "react";
import { Check, Loader2, Mail } from "lucide-react";
import { api, ApiError } from "@/lib/api";

export function NewsletterCard() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await api.subscribeNewsletter(email.trim());
      setStatus({ kind: "ok", message: res.message });
      if (!res.already_subscribed) setEmail("");
    } catch (err) {
      setStatus({
        kind: "error",
        message: err instanceof ApiError ? err.message : "Could not subscribe right now.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="folio-frame rounded-[10px] p-6"
      style={{ backgroundColor: "var(--surface)" }}
    >
      <div
        className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-[6px]"
        style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
      >
        <Mail className="h-4 w-4" />
      </div>
      <h3 className="font-editorial text-xl font-bold" style={{ color: "var(--ink)" }}>
        The Sunday Dispatch
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--ink-muted)" }}>
        Join the Bahumukh mailing list for updates on new regional essays, post-mortems, and weekend fiction.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-2.5">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@domain.com"
          className="w-full rounded-[6px] border px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--accent)]"
          style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
        />
        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-[6px] px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-95 disabled:opacity-60"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Subscribe free"}
        </button>
      </form>

      {status && (
        <p
          className="mt-3 flex items-start gap-1.5 text-xs"
          style={{ color: status.kind === "ok" ? "var(--teal)" : "var(--danger)" }}
        >
          {status.kind === "ok" && <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
          <span>{status.message}</span>
        </p>
      )}
    </div>
  );
}
