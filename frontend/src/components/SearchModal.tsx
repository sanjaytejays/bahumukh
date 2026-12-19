"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Loader2, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import type { PostSummary } from "@/lib/types";
import { formatDate } from "@/lib/utils";

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function SearchModal({ open, onClose }: SearchModalProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PostSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const handle = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.listPosts({ q: query.trim() || undefined, page_size: 6, sort: "latest" });
        setResults(res.items);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(handle);
  }, [query, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border shadow-2xl"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b px-4 py-3.5" style={{ borderColor: "var(--border)" }}>
          <Search className="h-5 w-5 shrink-0" style={{ color: "var(--ink-muted)" }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search essays, topics, tags, or ideas..."
            className="w-full bg-transparent text-base outline-none"
            style={{ color: "var(--ink)" }}
          />
          {loading && <Loader2 className="h-4 w-4 animate-spin" style={{ color: "var(--ink-muted)" }} />}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-lg p-1 hover:bg-[var(--surface-muted)]"
            style={{ color: "var(--ink-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {results.length === 0 && !loading ? (
            <div className="py-12 text-center text-sm" style={{ color: "var(--ink-muted)" }}>
              No stories found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="space-y-1">
              <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                {query.trim() ? "Matching Stories" : "Recent Stories"}
              </p>
              {results.map((post) => (
                <Link
                  key={post.id}
                  href={`/posts/${post.slug}`}
                  onClick={onClose}
                  className="group flex items-start justify-between gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-[var(--surface-muted)]"
                >
                  <div className="min-w-0">
                    <p
                      className="font-editorial truncate text-lg font-medium transition-colors group-hover:text-[var(--accent)]"
                      style={{ color: "var(--ink)" }}
                    >
                      {post.title}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs" style={{ color: "var(--ink-muted)" }}>
                      {post.author.display_name} · {formatDate(post.published_at)} ·{" "}
                      <Clock className="inline h-3 w-3" /> {post.reading_time_minutes} min
                    </p>
                  </div>
                  <ArrowRight
                    className="mt-1.5 h-4 w-4 shrink-0 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100"
                    style={{ color: "var(--accent)" }}
                  />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
