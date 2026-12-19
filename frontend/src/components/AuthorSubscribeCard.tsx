"use client";

import React, { useState } from "react";
import { Check, Loader2, Mail } from "lucide-react";
import { api, ApiError } from "@/lib/api";

interface AuthorSubscribeCardProps {
  username: string;
  displayName: string;
}

export function AuthorSubscribeCard({ username, displayName }: AuthorSubscribeCardProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await api.subscribeToAuthor(username, email.trim());
      setStatus({ kind: "ok", message: res.message });
      if (!res.already_subscribed) setEmail("");
    } catch (err) {
      setStatus({
        kind: "error",
        message: err instanceof ApiError ? err.message : "Subscription failed.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="rounded-2xl border p-6"
      style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    >
      <div className="flex items-start gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
        >
          <Mail className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <h3 className="font-editorial text-xl font-medium" style={{ color: "var(--ink)" }}>
            Subscribe to {displayName}
          </h3>
          <p className="mt-1 text-sm" style={{ color: "var(--ink-muted)" }}>
            Receive every new post directly as an email newsletter. Writers own their subscriber list — exportable anytime.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="reader@domain.com"
              className="flex-1 rounded-full border px-4 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
              style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60"
              style={{ backgroundColor: "var(--accent)" }}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Subscribe"}
            </button>
          </form>

          {status && (
            <p
              className={`mt-2.5 flex items-center gap-1.5 text-xs ${
                status.kind === "ok" ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"
              }`}
            >
              {status.kind === "ok" && <Check className="h-3.5 w-3.5" />}
              {status.message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
