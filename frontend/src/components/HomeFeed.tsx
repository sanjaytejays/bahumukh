"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Flame, Sparkles, TrendingUp, X } from "lucide-react";
import { api } from "@/lib/api";
import type { Category, PostSort, PostSummary, Tag } from "@/lib/types";
import { PostCard } from "@/components/PostCard";
import { NewsletterCard } from "@/components/NewsletterCard";
import { useSearchParams, useRouter } from "next/navigation";

export function HomeFeed() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const activeCategory = searchParams.get("category") || "";
  const activeTag = searchParams.get("tag") || "";
  const activeSort = (searchParams.get("sort") as PostSort) || "latest";
  const activePage = Math.max(1, Number(searchParams.get("page") || "1") || 1);

  const [featured, setFeatured] = useState<PostSummary | null>(null);
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [trending, setTrending] = useState<PostSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(patch).forEach(([k, v]) => {
      if (!v) next.delete(k);
      else next.set(k, v);
    });
    if (!("page" in patch)) next.delete("page");
    const qs = next.toString();
    router.push(qs ? `/?${qs}` : "/");
  };

  useEffect(() => {
    api.listCategories().then(setCategories).catch(() => {});
    api.listTags().then((t) => setTags(t.slice(0, 12))).catch(() => {});
    api
      .listPosts({ sort: "trending", page_size: 4 })
      .then((res) => setTrending(res.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setApiError(null);

    const load = async () => {
      try {
        const listRes = await api.listPosts({
          category: activeCategory || undefined,
          tag: activeTag || undefined,
          sort: activeSort,
          page: activePage,
          page_size: 9,
        });
        if (!alive) return;

        const showHero = !activeCategory && !activeTag && activeSort === "latest" && activePage === 1;
        if (showHero && listRes.items.length > 0) {
          const explicitFeatured = listRes.items.find((p) => p.is_featured) || listRes.items[0];
          setFeatured(explicitFeatured);
          setPosts(listRes.items.filter((p) => p.id !== explicitFeatured.id));
        } else {
          setFeatured(null);
          setPosts(listRes.items);
        }
        setTotalPages(listRes.total_pages);
      } catch {
        if (!alive) return;
        setApiError(
          "Could not reach the FastAPI backend. Start it with `uvicorn app.main:app --reload` inside `backend/`."
        );
      } finally {
        if (alive) setLoading(false);
      }
    };

    void load();
    return () => {
      alive = false;
    };
  }, [activeCategory, activeTag, activeSort, activePage]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      {/* Masthead */}
      <section className="mb-10 border-b pb-8" style={{ borderColor: "var(--border)" }}>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p
              className="text-xs font-semibold uppercase tracking-[0.2em]"
              style={{ color: "var(--accent)" }}
            >
              Essays · Engineering · Design · Culture
            </p>
            <h1
              className="font-editorial mt-2.5 text-4xl font-medium leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl"
              style={{ color: "var(--ink)" }}
            >
              Stories with many faces, written to linger.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed" style={{ color: "var(--ink-muted)" }}>
              Bahumukh is a calm editorial space for builders, designers, and essayists sharing thoughtful
              long-form work.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/write"
              className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-95"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Sparkles className="h-4 w-4" /> Start writing
            </Link>
            <Link
              href="/about"
              className="rounded-full border px-5 py-2.5 text-sm font-medium transition-colors hover:bg-[var(--surface-muted)]"
              style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
            >
              Our ethos
            </Link>
          </div>
        </div>
      </section>

      {/* API Error notice */}
      {apiError && (
        <div className="mb-8 rounded-2xl border border-amber-400/50 bg-amber-500/10 px-5 py-4 text-sm text-amber-900 dark:text-amber-200">
          {apiError}
        </div>
      )}

      {/* Featured Hero */}
      {!loading && featured && (
        <section className="mb-12">
          <PostCard post={featured} variant="featured" />
        </section>
      )}

      {/* Filter & Sort Bar */}
      <div className="mb-8 flex flex-col gap-4 border-b pb-5 md:flex-row md:items-center md:justify-between" style={{ borderColor: "var(--border)" }}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => updateParams({ category: null, tag: null })}
            className="rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor: !activeCategory && !activeTag ? "var(--ink)" : "var(--surface-muted)",
              color: !activeCategory && !activeTag ? "var(--bg)" : "var(--ink-secondary)",
            }}
          >
            All stories
          </button>
          {categories.map((cat) => {
            const active = activeCategory === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateParams({ category: active ? null : cat.slug, tag: null })}
                className="rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors hover:opacity-90"
                style={{
                  backgroundColor: active ? cat.accent_color : "var(--surface-muted)",
                  color: active ? "#ffffff" : "var(--ink-secondary)",
                }}
              >
                {cat.name}
              </button>
            );
          })}
          {activeTag && (
            <button
              type="button"
              onClick={() => updateParams({ tag: null })}
              className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium"
              style={{
                borderColor: "var(--accent)",
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent-ink)",
              }}
            >
              #{activeTag} <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-full border p-1 self-start" style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}>
          {[
            { id: "latest" as const, label: "Latest" },
            { id: "trending" as const, label: "Trending" },
            { id: "popular" as const, label: "Popular" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => updateParams({ sort: tab.id })}
              className="rounded-full px-3 py-1 text-xs font-medium transition-colors"
              style={{
                backgroundColor: activeSort === tab.id ? "var(--surface-muted)" : "transparent",
                color: activeSort === tab.id ? "var(--ink)" : "var(--ink-muted)",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content + Sidebar */}
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-80 animate-pulse rounded-2xl border"
                  style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
                />
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div
              className="rounded-2xl border px-6 py-16 text-center"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              <p className="font-editorial text-2xl font-medium" style={{ color: "var(--ink)" }}>
                No stories match this filter yet
              </p>
              <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
                Try switching categories or publish the first story in this topic.
              </p>
              <button
                type="button"
                onClick={() => updateParams({ category: null, tag: null, sort: "latest" })}
                className="mt-5 rounded-full border px-4 py-2 text-sm font-medium"
                style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2">
                {posts.map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={activePage <= 1}
                    onClick={() => updateParams({ page: String(activePage - 1) })}
                    className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium disabled:opacity-40"
                    style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Previous
                  </button>
                  <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                    Page {activePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={activePage >= totalPages}
                    onClick={() => updateParams({ page: String(activePage + 1) })}
                    className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium disabled:opacity-40"
                    style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
                  >
                    Next <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-8 lg:col-span-4">
          {/* Trending */}
          {trending.length > 0 && (
            <div
              className="rounded-2xl border p-6"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div className="mb-3 flex items-center gap-2">
                <TrendingUp className="h-4 w-4" style={{ color: "var(--accent)" }} />
                <h3 className="font-editorial text-xl font-medium" style={{ color: "var(--ink)" }}>
                  Most Read
                </h3>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                {trending.map((post, i) => (
                  <PostCard key={post.id} post={post} variant="compact" index={i} />
                ))}
              </div>
            </div>
          )}

          {/* Newsletter */}
          <NewsletterCard />

          {/* Tags */}
          {tags.length > 0 && (
            <div
              className="rounded-2xl border p-6"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div className="mb-3 flex items-center gap-2">
                <Flame className="h-4 w-4" style={{ color: "var(--accent)" }} />
                <h3 className="font-editorial text-xl font-medium" style={{ color: "var(--ink)" }}>
                  Popular Topics
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => updateParams({ tag: tag.slug, category: null })}
                    className="rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    style={{
                      borderColor: activeTag === tag.slug ? "var(--accent)" : "var(--border)",
                      color: activeTag === tag.slug ? "var(--accent)" : "var(--ink-secondary)",
                    }}
                  >
                    {tag.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
