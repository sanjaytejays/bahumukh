"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, EyeOff, Flag, Shield, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { AdminOverview, PostSummary, ReportItem } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { formatDate } from "@/lib/utils";

export default function AdminModerationPage() {
  const { user, accessToken, loading: authLoading } = useAuth();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [tab, setTab] = useState<"reports" | "posts">("reports");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const [ov, ps, rs] = await Promise.all([
        api.adminOverview(token),
        api.adminListPosts(token),
        api.adminListReports(token),
      ]);
      setOverview(ov);
      setPosts(ps);
      setReports(rs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load moderation queue.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!accessToken) {
      setLoading(false);
      return;
    }
    void load(accessToken);
  }, [accessToken, authLoading]);

  const handleModerate = async (postId: string, status: "approved" | "hidden") => {
    if (!accessToken) return;
    try {
      await api.adminModeratePost(
        postId,
        {
          moderation_status: status,
          moderation_note: status === "hidden" ? "Hidden by moderator" : "Approved by moderator",
        },
        accessToken
      );
      await load(accessToken);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Moderation action failed.");
    }
  };

  const handleDeletePost = async (post: PostSummary) => {
    if (!accessToken) return;
    if (!window.confirm(`Permanently delete "${post.title}"?`)) return;
    try {
      await api.adminDeletePost(post.id, accessToken);
      await load(accessToken);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Delete failed.");
    }
  };

  const handleDismissReport = async (reportId: string) => {
    if (!accessToken) return;
    try {
      await api.adminUpdateReport(reportId, "dismissed", accessToken);
      await load(accessToken);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to dismiss report.");
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <div className="h-64 animate-pulse rounded-2xl" style={{ backgroundColor: "var(--surface-muted)" }} />
      </div>
    );
  }

  if (!user || error?.toLowerCase().includes("admin")) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <Shield className="mx-auto h-10 w-10" style={{ color: "var(--accent)" }} />
        <h1 className="font-editorial mt-3 text-4xl font-medium" style={{ color: "var(--ink)" }}>
          Admin access required
        </h1>
        <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--ink-muted)" }}>
          {error || "Sign in with an admin account to review reported posts and moderate Bahumukh."}
        </p>
        <p className="mt-4 rounded-xl border p-3 font-mono text-xs" style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}>
          Promote your user in Supabase SQL Editor:<br />
          update public.profiles set role = &apos;admin&apos; where username = &apos;your_username&apos;;
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-full px-6 py-2.5 text-sm font-medium text-white"
          style={{ backgroundColor: "var(--accent)" }}
        >
          Back home
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-2.5">
        <Shield className="h-5 w-5" style={{ color: "var(--accent)" }} />
        <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--accent)" }}>
          Moderation Console
        </p>
      </div>
      <h1 className="font-editorial mt-1.5 text-4xl font-medium" style={{ color: "var(--ink)" }}>
        Trust &amp; Safety
      </h1>

      {overview && (
        <div className="mt-8 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Total Posts", val: overview.total_posts },
            { label: "Published", val: overview.published_posts },
            { label: "Flagged", val: overview.flagged_posts },
            { label: "Hidden", val: overview.hidden_posts },
            { label: "Open Reports", val: overview.open_reports },
            { label: "Users", val: overview.total_users },
          ].map((m) => (
            <div key={m.label} className="rounded-2xl border p-4" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
              <p className="text-[11px] font-medium" style={{ color: "var(--ink-muted)" }}>{m.label}</p>
              <p className="font-editorial mt-1 text-2xl font-medium" style={{ color: "var(--ink)" }}>{m.val}</p>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-xl border border-red-300 bg-red-500/10 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mt-10 flex gap-6 border-b" style={{ borderColor: "var(--border)" }}>
        <button
          type="button"
          onClick={() => setTab("reports")}
          className="-mb-px border-b-2 pb-3 text-sm font-medium"
          style={{
            borderColor: tab === "reports" ? "var(--accent)" : "transparent",
            color: tab === "reports" ? "var(--ink)" : "var(--ink-muted)",
          }}
        >
          Reports Queue ({reports.filter((r) => r.status === "open").length} open)
        </button>
        <button
          type="button"
          onClick={() => setTab("posts")}
          className="-mb-px border-b-2 pb-3 text-sm font-medium"
          style={{
            borderColor: tab === "posts" ? "var(--accent)" : "transparent",
            color: tab === "posts" ? "var(--ink)" : "var(--ink-muted)",
          }}
        >
          All Posts ({posts.length})
        </button>
      </div>

      <div className="mt-6">
        {tab === "reports" ? (
          reports.length === 0 ? (
            <div className="rounded-2xl border p-12 text-center text-sm" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", color: "var(--ink-muted)" }}>
              All clear — no community reports right now.
            </div>
          ) : (
            <div className="divide-y rounded-2xl border" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
              {reports.map((r) => (
                <div key={r.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Flag className="h-3.5 w-3.5 text-red-600" />
                      <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-red-700">
                        {r.reason.replace("_", " ")}
                      </span>
                      <span className="rounded-full border px-2 py-0.5 text-[10px] uppercase" style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}>
                        {r.status}
                      </span>
                    </div>
                    {r.post_slug ? (
                      <Link href={`/post/${r.post_slug}`} className="font-editorial mt-1.5 block text-lg font-medium hover:text-[var(--accent)]" style={{ color: "var(--ink)" }}>
                        {r.post_title || r.post_id}
                      </Link>
                    ) : (
                      <p className="mt-1 text-sm font-medium">{r.post_title || r.post_id}</p>
                    )}
                    {r.details && <p className="mt-1 text-xs" style={{ color: "var(--ink-secondary)" }}>{r.details}</p>}
                    <p className="mt-1 text-[11px]" style={{ color: "var(--ink-muted)" }}>Reported {formatDate(r.created_at)}</p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleModerate(r.post_id, "hidden")}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      <EyeOff className="h-3.5 w-3.5" /> Hide post
                    </button>
                    {r.status === "open" && (
                      <button
                        type="button"
                        onClick={() => handleDismissReport(r.id)}
                        className="rounded-full border px-3 py-1.5 text-xs font-medium"
                        style={{ borderColor: "var(--border-strong)", color: "var(--ink-secondary)" }}
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="divide-y rounded-2xl border" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
            {posts.map((post) => (
              <div key={post.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/post/${post.slug}`} className="font-editorial truncate text-lg font-medium hover:text-[var(--accent)]" style={{ color: "var(--ink)" }}>
                      {post.title}
                    </Link>
                    {post.moderation_status === "flagged" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        <AlertTriangle className="h-3 w-3" /> Flagged
                      </span>
                    )}
                    {post.moderation_status === "hidden" && (
                      <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                        Hidden
                      </span>
                    )}
                    {(post.reports_count || 0) > 0 && (
                      <span className="text-[11px] font-semibold text-red-600">
                        {post.reports_count} open report(s)
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "var(--ink-muted)" }}>
                    by {post.author.display_name} (@{post.author.username})
                    {post.is_anonymous ? " [publishing anonymously]" : ""} · {post.status}
                  </p>
                  {post.moderation_note && (
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                      Filter note: {post.moderation_note}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {post.moderation_status !== "approved" && (
                    <button
                      type="button"
                      onClick={() => handleModerate(post.id, "approved")}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-400 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-500/10"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Restore
                    </button>
                  )}
                  {post.moderation_status !== "hidden" && (
                    <button
                      type="button"
                      onClick={() => handleModerate(post.id, "hidden")}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-400 px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-500/10"
                    >
                      <EyeOff className="h-3.5 w-3.5" /> Hide
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeletePost(post)}
                    className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
