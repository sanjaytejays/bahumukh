"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  Headphones,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import type { Category, LanguageCode, PostSort, PostSummary, Tag } from "@/lib/types";
import { LANGUAGES } from "@/lib/languages";
import { PostCard } from "@/components/PostCard";
import { NewsletterCard } from "@/components/NewsletterCard";
import { useSearchParams, useRouter } from "next/navigation";

export function HomeFeed() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const activeCategory = searchParams.get("category") || "";
  const activeTag = searchParams.get("tag") || "";
  const activeLanguage = (searchParams.get("lang") || "") as LanguageCode | "";
  const activeQuery = searchParams.get("q") || "";
  const activeAnon = searchParams.get("anon") === "1";
  const activeAudio = searchParams.get("audio") === "1";
  const activeSort = (searchParams.get("sort") as PostSort) || "latest";
  const activePage = Math.max(1, Number(searchParams.get("page") || "1") || 1);

  const [searchInput, setSearchInput] = useState(activeQuery);
  const [featured, setFeatured] = useState<PostSummary | null>(null);
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [trending, setTrending] = useState<PostSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(activeQuery);
  }, [activeQuery]);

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
    api.listTags().then((t) => setTags(t.slice(0, 18))).catch(() => {});
    api
      .listPosts({ sort: "trending", page_size: 4 })
      .then((res) => setTrending(res.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setApiError(null);

    api
      .listPosts({
        q: activeQuery || undefined,
        category: activeCategory || undefined,
        tag: activeTag || undefined,
        language: (activeLanguage || undefined) as LanguageCode | undefined,
        anonymous: activeAnon ? true : undefined,
        has_audio: activeAudio ? true : undefined,
        sort: activeSort,
        page: activePage,
        page_size: 9,
      })
      .then((listRes) => {
        if (!alive) return;
        const isCleanHome =
          !activeQuery &&
          !activeCategory &&
          !activeTag &&
          !activeLanguage &&
          !activeAnon &&
          !activeAudio &&
          activeSort === "latest" &&
          activePage === 1;
        if (isCleanHome && listRes.items.length > 0) {
          const explicit = listRes.items.find((p) => p.is_featured) || listRes.items[0];
          setFeatured(explicit);
          setPosts(listRes.items.filter((p) => p.id !== explicit.id));
        } else {
          setFeatured(null);
          setPosts(listRes.items);
        }
        setTotalPages(listRes.total_pages);
      })
      .catch(() => {
        if (!alive) return;
        setApiError(
          "Could not reach the FastAPI backend. Start it with `uvicorn app.main:app --reload` inside `backend/`."
        );
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [activeQuery, activeCategory, activeTag, activeLanguage, activeAnon, activeAudio, activeSort, activePage]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParams({ q: searchInput.trim() || null });
  };

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-8 sm:py-12">
      {/* Masthead */}
      <section className="mb-8 border-b pb-8" style={{ borderColor: "var(--border)" }}>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--teal)" }}>
              Multi-User · Regional Languages · Anonymous Deep Dives · Audio Notes
            </p>
            <h1
              className="font-editorial mt-2.5 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl"
              style={{ color: "var(--ink)" }}
            >
              Stories with many faces, written to linger.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed" style={{ color: "var(--ink-muted)" }}>
              Write in English, Hindi, Kannada, Tamil, Marathi, or Bengali. Publish under your name or a
              verified pseudonym, own your newsletter subscribers, and attach a 2-minute voice note.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/write"
              className="inline-flex items-center gap-2 rounded-[6px] px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-95"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
            >
              <Sparkles className="h-4 w-4" /> Start writing
            </Link>
            <Link
              href="/about"
              className="rounded-[6px] border px-5 py-2.5 text-sm font-medium transition-colors hover:bg-[var(--surface-muted)]"
              style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
            >
              Our ethos
            </Link>
          </div>
        </div>

        {/* Inline Search Bar + Language Pills */}
        <div className="mt-7 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={handleSearchSubmit} className="relative w-full max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--ink-muted)" }}
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search post-mortems, UPSC, fiction, authors..."
              className="w-full rounded-[6px] border py-2.5 pl-10 pr-20 text-sm outline-none transition-colors focus:border-[var(--accent)]"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", color: "var(--ink)" }}
            />
            {activeQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  updateParams({ q: null });
                }}
                className="absolute right-14 top-1/2 -translate-y-1/2 p-1 text-xs opacity-60 hover:opacity-100"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-[4px] px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
            >
              Find
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => updateParams({ lang: null })}
              className="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
              style={{
                borderColor: !activeLanguage ? "var(--ink)" : "var(--border)",
                backgroundColor: !activeLanguage ? "var(--ink)" : "var(--surface)",
                color: !activeLanguage ? "var(--bg)" : "var(--ink-secondary)",
              }}
            >
              All languages
            </button>
            {LANGUAGES.map((lang) => {
              const active = activeLanguage === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => updateParams({ lang: active ? null : lang.code })}
                  className="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
                  style={{
                    borderColor: active ? "var(--teal)" : "var(--border)",
                    backgroundColor: active ? "var(--teal-soft)" : "var(--surface)",
                    color: active ? "var(--teal-ink)" : "var(--ink-secondary)",
                  }}
                >
                  {lang.native}
                </button>
              );
            })}
          </div>
        </div>
      </section>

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

      {/* Category & Quick Filters Bar */}
      <div className="mb-8 space-y-4 border-b pb-5" style={{ borderColor: "var(--border)" }}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => updateParams({ category: null, tag: null, anon: null, audio: null })}
            className="rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor:
                !activeCategory && !activeTag && !activeAnon && !activeAudio
                  ? "var(--ink)"
                  : "var(--surface-muted)",
              color:
                !activeCategory && !activeTag && !activeAnon && !activeAudio
                  ? "var(--bg)"
                  : "var(--ink-secondary)",
            }}
          >
            All niches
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
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => updateParams({ anon: activeAnon ? null : "1" })}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors"
              style={{
                borderColor: activeAnon ? "var(--teal)" : "var(--border)",
                backgroundColor: activeAnon ? "var(--teal-soft)" : "var(--surface)",
                color: activeAnon ? "var(--teal-ink)" : "var(--ink-secondary)",
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Anonymous Deep Dives
            </button>

            <button
              type="button"
              onClick={() => updateParams({ audio: activeAudio ? null : "1" })}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors"
              style={{
                borderColor: activeAudio ? "var(--teal)" : "var(--border)",
                backgroundColor: activeAudio ? "var(--teal-soft)" : "var(--surface)",
                color: activeAudio ? "var(--teal-ink)" : "var(--ink-secondary)",
              }}
            >
              <Headphones className="h-3.5 w-3.5" /> With Audio Note
            </button>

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

          <div className="flex items-center gap-1 rounded-full border p-1" style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}>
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
                No stories match these filters yet
              </p>
              <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
                Be the first voice in this language or niche — write publicly or under a verified pseudonym.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  href="/write"
                  className="rounded-full px-5 py-2 text-sm font-medium text-white"
                  style={{ backgroundColor: "var(--accent)" }}
                >
                  Write the first story
                </Link>
                {(activeCategory || activeTag || activeLanguage || activeQuery || activeAnon || activeAudio) && (
                  <button
                    type="button"
                    onClick={() => router.push("/")}
                    className="rounded-full border px-4 py-2 text-sm font-medium"
                    style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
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

          <NewsletterCard />

          {tags.length > 0 && (
            <div
              className="rounded-2xl border p-6"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div className="mb-3 flex items-center gap-2">
                <Flame className="h-4 w-4" style={{ color: "var(--accent)" }} />
                <h3 className="font-editorial text-xl font-medium" style={{ color: "var(--ink)" }}>
                  Filter by Tag
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => updateParams({ tag: activeTag === tag.slug ? null : tag.slug })}
                    className="rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    style={{
                      borderColor: activeTag === tag.slug ? "var(--accent)" : "var(--border)",
                      backgroundColor: activeTag === tag.slug ? "var(--accent-soft)" : "transparent",
                      color: activeTag === tag.slug ? "var(--accent-ink)" : "var(--ink-secondary)",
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
