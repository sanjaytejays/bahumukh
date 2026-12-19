"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Download,
  Edit3,
  Eye,
  FileText,
  Headphones,
  Heart,
  Mail,
  PenLine,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { api, API_BASE_URL, ApiError } from "@/lib/api";
import type { AuthorStats, AuthorSubscriber, NewsletterDispatch, PostSummary } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { PostCard } from "@/components/PostCard";
import { formatCompactNumber, formatDate } from "@/lib/utils";

export default function DashboardPage() {
  const { user, accessToken, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<"published" | "drafts" | "bookmarks" | "subscribers">("published");
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [bookmarks, setBookmarks] = useState<PostSummary[]>([]);
  const [subscribers, setSubscribers] = useState<AuthorSubscriber[]>([]);
  const [dispatches, setDispatches] = useState<NewsletterDispatch[]>([]);
  const [stats, setStats] = useState<AuthorStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const [myPosts, myBookmarks, myStats, mySubs, myDispatches] = await Promise.all([
        api.listMyPosts(token),
        api.listMyBookmarks(token),
        api.getMyStats(token),
        api.listMySubscribers(token),
        api.listMyDispatches(token),
      ]);
      setPosts(myPosts);
      setBookmarks(myBookmarks);
      setStats(myStats);
      setSubscribers(mySubs);
      setDispatches(myDispatches);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load studio data.");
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
    void loadData(accessToken);
  }, [accessToken, authLoading]);

  const handleToggleStatus = async (post: PostSummary) => {
    if (!accessToken) return;
    const nextStatus = post.status === "published" ? "draft" : "published";
    try {
      await api.updatePost(post.id, { status: nextStatus }, accessToken);
      await loadData(accessToken);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update status.");
    }
  };

  const handleDispatch = async (post: PostSummary) => {
    if (!accessToken) return;
    if (!window.confirm(`Send "${post.title}" as a newsletter dispatch to your ${subscribers.length} subscribers?`)) {
      return;
    }
    try {
      const d = await api.dispatchPostNewsletter(post.id, accessToken);
      setNotice(`Newsletter dispatch logged for ${d.recipient_count} subscriber(s).`);
      setTimeout(() => setNotice(null), 4000);
      await loadData(accessToken);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send dispatch.");
    }
  };

  const handleExportCsv = async () => {
    if (!accessToken) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/newsletter/me/subscribers/export`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "bahumukh-subscribers.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Could not export subscribers CSV.");
    }
  };

  const handleRemoveSubscriber = async (id: string) => {
    if (!accessToken) return;
    try {
      await api.deleteMySubscriber(id, accessToken);
      await loadData(accessToken);
    } catch {
      setError("Could not remove subscriber.");
    }
  };

  const handleDelete = async (post: PostSummary) => {
    if (!accessToken) return;
    if (!window.confirm(`Delete "${post.title}"? This cannot be undone.`)) return;
    try {
      await api.deletePost(post.id, accessToken);
      await loadData(accessToken);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete post.");
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <div className="h-64 animate-pulse rounded-2xl" style={{ backgroundColor: "var(--surface-muted)" }} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="font-editorial text-4xl font-medium" style={{ color: "var(--ink)" }}>
          Author Studio
        </h1>
        <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--ink-muted)" }}>
          Sign in to manage drafts, pseudonymous deep dives, newsletter subscribers, and audio summaries.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-full px-6 py-2.5 text-sm font-medium text-white"
          style={{ backgroundColor: "var(--accent)" }}
        >
          Sign in to continue
        </Link>
      </div>
    );
  }

  const published = posts.filter((p) => p.status === "published");
  const drafts = posts.filter((p) => p.status === "draft");
  const currentList = tab === "published" ? published : drafts;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: "var(--accent)" }}>
            Author Studio
          </p>
          <h1 className="font-editorial mt-1.5 text-4xl font-medium" style={{ color: "var(--ink)" }}>
            Your stories &amp; audience
          </h1>
        </div>
        <Link
          href="/write"
          className="inline-flex items-center gap-2 rounded-[6px] px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-95"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
        >
          <PenLine className="h-4 w-4" /> New story
        </Link>
      </div>

      {/* Stats */}
      {stats && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Subscribers", value: formatCompactNumber(stats.subscribers_count || 0), icon: Mail },
            { label: "Total views", value: formatCompactNumber(stats.total_views), icon: Eye },
            { label: "Total likes", value: formatCompactNumber(stats.total_likes), icon: Heart },
            { label: "Published", value: String(stats.published_posts), icon: FileText },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-2xl border p-5"
                style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
              >
                <div className="flex items-center justify-between" style={{ color: "var(--ink-muted)" }}>
                  <span className="text-xs font-medium">{stat.label}</span>
                  <Icon className="h-4 w-4" style={{ color: "var(--accent)" }} />
                </div>
                <p className="font-editorial mt-2 text-3xl font-medium" style={{ color: "var(--ink)" }}>
                  {stat.value}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {notice && (
        <div className="mt-6 flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          <Check className="h-4 w-4" /> {notice}
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-xl border border-red-300 bg-red-500/10 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="mt-10 flex flex-wrap items-center gap-6 border-b" style={{ borderColor: "var(--border)" }}>
        {[
          { id: "published" as const, label: `Published (${published.length})` },
          { id: "drafts" as const, label: `Drafts (${drafts.length})` },
          { id: "subscribers" as const, label: `Subscribers (${subscribers.length})` },
          { id: "bookmarks" as const, label: `Saved (${bookmarks.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className="-mb-px border-b-2 pb-3 text-sm font-medium transition-colors"
            style={{
              borderColor: tab === t.id ? "var(--accent)" : "transparent",
              color: tab === t.id ? "var(--ink)" : "var(--ink-muted)",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl" style={{ backgroundColor: "var(--surface-muted)" }} />
            ))}
          </div>
        ) : tab === "subscribers" ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm" style={{ color: "var(--ink-muted)" }}>
                You own your subscriber list. Export it anytime as CSV with zero lock-in.
              </p>
              <button
                type="button"
                disabled={subscribers.length === 0}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)] disabled:opacity-40"
                style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>

            {subscribers.length === 0 ? (
              <div className="rounded-2xl border p-12 text-center text-sm" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", color: "var(--ink-muted)" }}>
                No subscribers yet. Readers can subscribe directly on any of your public stories or your <code className="font-mono">/u/username</code> profile.
              </div>
            ) : (
              <div className="divide-y rounded-2xl border" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
                {subscribers.map((sub) => (
                  <div key={sub.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div>
                      <p className="text-sm font-medium" style={{ color: "var(--ink)" }}>{sub.email}</p>
                      <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                        Subscribed {formatDate(sub.created_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveSubscriber(sub.id)}
                      className="rounded-full p-2 text-red-600 hover:bg-red-500/10"
                      aria-label="Remove subscriber"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {dispatches.length > 0 && (
              <div>
                <h3 className="font-editorial mb-3 text-xl font-medium" style={{ color: "var(--ink)" }}>
                  Recent Newsletter Dispatches
                </h3>
                <div className="divide-y rounded-2xl border" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
                  {dispatches.map((d) => (
                    <div key={d.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
                      <span className="font-medium" style={{ color: "var(--ink)" }}>{d.subject}</span>
                      <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                        {d.recipient_count} recipients · {formatDate(d.sent_at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : tab === "bookmarks" ? (
          bookmarks.length === 0 ? (
            <p className="py-16 text-center text-sm" style={{ color: "var(--ink-muted)" }}>
              No bookmarked stories yet.
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {bookmarks.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          )
        ) : currentList.length === 0 ? (
          <div
            className="rounded-2xl border px-6 py-16 text-center"
            style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
          >
            <p className="font-editorial text-2xl font-medium" style={{ color: "var(--ink)" }}>
              No {tab} yet
            </p>
            <Link
              href="/write"
              className="mt-4 inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-sm font-medium text-white"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <PenLine className="h-3.5 w-3.5" /> Start writing
            </Link>
          </div>
        ) : (
          <div className="divide-y rounded-2xl border" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
            {currentList.map((post) => (
              <div key={post.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={post.status === "published" ? `/post/${post.slug}` : `/edit/${post.id}`}
                      className="font-editorial block truncate text-xl font-medium hover:text-[var(--accent)]"
                      style={{ color: "var(--ink)" }}
                    >
                      {post.title}
                    </Link>
                    {post.is_anonymous && (
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}>
                        <ShieldCheck className="h-3 w-3" /> Pseudonymous
                      </span>
                    )}
                    {post.audio_url && (
                      <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]" style={{ borderColor: "var(--border)", color: "var(--accent)" }}>
                        <Headphones className="h-3 w-3" /> Audio
                      </span>
                    )}
                    {post.moderation_status === "flagged" && (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        Flagged
                      </span>
                    )}
                    {post.moderation_status === "hidden" && (
                      <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                        Hidden by Admin
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "var(--ink-muted)" }}>
                    {formatDate(post.published_at || post.updated_at)} · {post.reading_time_minutes} min read ·{" "}
                    {post.views_count} views · {post.likes_count} likes
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {post.status === "published" && !post.is_anonymous && (
                    <button
                      type="button"
                      onClick={() => handleDispatch(post)}
                      className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)]"
                      style={{ borderColor: "var(--accent)", color: "var(--accent)" }}
                    >
                      <Send className="h-3 w-3" /> Send Newsletter
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(post)}
                    className="rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)]"
                    style={{ borderColor: "var(--border-strong)", color: "var(--ink-secondary)" }}
                  >
                    {post.status === "published" ? "Unpublish" : "Publish"}
                  </button>
                  <Link
                    href={`/edit/${post.id}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border hover:bg-[var(--surface-muted)]"
                    style={{ borderColor: "var(--border)", color: "var(--ink-secondary)" }}
                    aria-label="Edit story"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(post)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-red-200 text-red-600 hover:bg-red-500/10"
                    aria-label="Delete story"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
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
