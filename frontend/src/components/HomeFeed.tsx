"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Flame,
  Headphones,
  MessageSquare,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { social } from "@/lib/social";
import type { AuthorSummary, Category, LanguageCode, PostSort, PostSummary, Tag, ThoughtItem } from "@/lib/types";
import { getLanguageLabel, LANGUAGES } from "@/lib/languages";
import { PostCard } from "@/components/PostCard";
import { MomentsBar } from "@/components/MomentsBar";
import { ThoughtComposer } from "@/components/ThoughtComposer";
import { ThoughtCard } from "@/components/ThoughtCard";
import { FollowButton } from "@/components/FollowButton";
import { useAuth } from "./AuthProvider";
import { getInitials } from "@/lib/utils";

type FeedTab = "foryou" | "following" | "thoughts" | "articles";

export function HomeFeed() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();

  const activeTab = (searchParams.get("tab") as FeedTab) || "foryou";
  const activeCategory = searchParams.get("category") || "";
  const activeTag = searchParams.get("tag") || "";
  const activeLanguage = (searchParams.get("lang") || "") as LanguageCode | "";
  const activeQuery = searchParams.get("q") || "";
  const activeAnon = searchParams.get("anon") === "1";
  const activeAudio = searchParams.get("audio") === "1";
  const activeSort = (searchParams.get("sort") as PostSort) || "latest";

  const [searchInput, setSearchInput] = useState(activeQuery);
  const [articles, setArticles] = useState<PostSummary[]>([]);
  const [thoughts, setThoughts] = useState<ThoughtItem[]>([]);
  const [trending, setTrending] = useState<PostSummary[]>([]);
  const [people, setPeople] = useState<Array<AuthorSummary & { is_following: boolean }>>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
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
    const qs = next.toString();
    router.push(qs ? `/?${qs}` : "/");
  };

  useEffect(() => {
    api.listCategories().then(setCategories).catch(() => {});
    api.listTags().then((t) => setTags(t.slice(0, 12))).catch(() => {});
    api.listPosts({ sort: "trending", page_size: 4 }).then((r) => setTrending(r.items)).catch(() => {});
    social.listPeople(4).then(setPeople).catch(() => {});
  }, [user?.id]);

  const loadFeed = async () => {
    setLoading(true);
    setApiError(null);
    try {
      const wantArticles = activeTab === "foryou" || activeTab === "articles" || activeTab === "following";
      const wantThoughts = activeTab === "foryou" || activeTab === "thoughts" || activeTab === "following";

      const [articleRes, thoughtRes, followingIds] = await Promise.all([
        wantArticles
          ? api.listPosts({
              q: activeQuery || undefined,
              category: activeCategory || undefined,
              tag: activeTag || undefined,
              language: (activeLanguage || undefined) as LanguageCode | undefined,
              anonymous: activeAnon ? true : undefined,
              has_audio: activeAudio ? true : undefined,
              sort: activeSort,
              page_size: 20,
            })
          : Promise.resolve({ items: [] as PostSummary[] }),
        wantThoughts
          ? social.listThoughts({
              followingOnly: activeTab === "following",
              language: (activeLanguage || undefined) as LanguageCode | undefined,
              query: activeQuery || undefined,
              limit: 30,
            })
          : Promise.resolve([] as ThoughtItem[]),
        activeTab === "following" ? social.getFollowingIds() : Promise.resolve([] as string[]),
      ]);

      let nextArticles = articleRes.items;
      if (activeTab === "following") {
        const allowSet = new Set([...followingIds, ...(user ? [user.id] : [])]);
        nextArticles = nextArticles.filter((a) => !a.is_anonymous && allowSet.has(a.author.id));
      }

      setArticles(nextArticles);
      setThoughts(thoughtRes);
    } catch {
      setApiError("Could not load feed from Supabase. Check frontend/.env.local.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFeed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, activeQuery, activeCategory, activeTag, activeLanguage, activeAnon, activeAudio, activeSort, user?.id]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParams({ q: searchInput.trim() || null });
  };

  const hasFilters = Boolean(activeCategory || activeTag || activeLanguage || activeAnon || activeAudio || activeQuery);

  return (
    <div className="grid grid-cols-1 gap-6 px-4 py-4 lg:px-0 lg:py-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      {/* ================================================================
          CENTER EDITORIAL & SOCIAL STREAM (Stitch max-w-[680px])
          ================================================================ */}
      <div className="mx-auto flex w-full max-w-[680px] flex-col gap-6">
        {/* 6-Hour Moments Arc Strip */}
        <MomentsBar />

        {apiError && (
          <div className="rounded-[16px] border border-amber-400/50 bg-amber-500/10 px-5 py-4 text-sm text-amber-900 dark:text-amber-200">
            {apiError}
          </div>
        )}

        {/* Sliding Rounded-Full Pill Feed Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Feed streams"
            className="flex flex-wrap items-center gap-1 rounded-full border p-1 sm:inline-flex"
            style={{
              backgroundColor: "var(--surface-container)",
              borderColor: "var(--border)",
            }}
          >
            {[
              { id: "foryou" as const, label: "For You" },
              { id: "following" as const, label: "Following" },
              { id: "thoughts" as const, label: "Thoughts" },
              { id: "articles" as const, label: "Articles" },
            ].map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => updateParams({ tab: t.id === "foryou" ? null : t.id })}
                  className="spring-press rounded-full px-4 py-1.5 text-[14px] font-semibold transition-colors"
                  style={{
                    backgroundColor: active ? "var(--accent)" : "transparent",
                    color: active ? "var(--accent-on)" : "var(--ink-secondary)",
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
          <span
            className="hidden font-mono text-[12px] sm:inline"
            style={{ color: "var(--ink-muted)" }}
          >
            Chronological + Curated
          </span>
        </div>

        {/* Inline Thought Composer */}
        {activeTab !== "articles" && <ThoughtComposer onPosted={loadFeed} />}

        {/* Compact Filter Pills (visible neatly under composer) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {activeTab !== "thoughts" && (
            <>
              <button
                type="button"
                onClick={() => updateParams({ anon: activeAnon ? null : "1" })}
                className="spring-press inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] font-medium"
                style={{
                  borderColor: activeAnon ? "var(--tertiary)" : "var(--border)",
                  backgroundColor: activeAnon ? "var(--tertiary-soft)" : "var(--surface)",
                  color: activeAnon ? "var(--tertiary-ink)" : "var(--ink-secondary)",
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Pseudonymous
              </button>
              <button
                type="button"
                onClick={() => updateParams({ audio: activeAudio ? null : "1" })}
                className="spring-press inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] font-medium"
                style={{
                  borderColor: activeAudio ? "var(--accent)" : "var(--border)",
                  backgroundColor: activeAudio ? "var(--accent-soft)" : "var(--surface)",
                  color: activeAudio ? "var(--accent-ink)" : "var(--ink-secondary)",
                }}
              >
                <Headphones className="h-3.5 w-3.5" /> Audio Note
              </button>
            </>
          )}

          {activeTab !== "thoughts" &&
            categories.slice(0, 6).map((cat) => {
              const selected = activeCategory === cat.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => updateParams({ category: selected ? null : cat.slug })}
                  className="spring-press rounded-full px-3 py-1 text-[12px] font-medium"
                  style={{
                    backgroundColor: selected ? "var(--accent-soft)" : "var(--surface-container)",
                    color: selected ? "var(--accent-ink)" : "var(--ink-secondary)",
                  }}
                >
                  {cat.name}
                </button>
              );
            })}

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                router.push(activeTab === "foryou" ? "/" : `/?tab=${activeTab}`);
              }}
              className="spring-press inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold"
              style={{ color: "var(--accent)" }}
            >
              <X className="h-3.5 w-3.5" /> Reset
            </button>
          )}
        </div>

        {/* Mobile Search Bar (hidden on xl where right rail has it) */}
        <form onSubmit={handleSearchSubmit} className="relative xl:hidden">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--ink-muted)" }}
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search writers, niches, languages..."
            className="w-full rounded-full border py-2.5 pl-10 pr-4 text-[13px] outline-none focus:ring-2 focus:ring-[var(--accent)]"
            style={{
              backgroundColor: "var(--surface-muted)",
              borderColor: "var(--border)",
              color: "var(--ink)",
            }}
          />
        </form>

        {/* Hybrid Feed Stream */}
        {loading ? (
          <div className="flex flex-col gap-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-[16px]"
                style={{ backgroundColor: "var(--surface-container)" }}
              />
            ))}
          </div>
        ) : activeTab === "thoughts" ? (
          thoughts.length === 0 ? (
            <div
              className="rounded-[16px] border p-12 text-center text-sm"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", color: "var(--ink-muted)" }}
            >
              <MessageSquare className="mx-auto mb-2 h-8 w-8 opacity-40" />
              No Thoughts yet — share the first observation above.
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {thoughts.map((th) => (
                <ThoughtCard key={th.id} thought={th} onRefresh={loadFeed} />
              ))}
            </div>
          )
        ) : activeTab === "articles" ? (
          articles.length === 0 ? (
            <div
              className="rounded-[16px] border p-12 text-center text-sm"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", color: "var(--ink-muted)" }}
            >
              No Articles match these filters yet.
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {articles.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          )
        ) : (
          <div className="flex flex-col gap-4">
            {thoughts.length === 0 && articles.length === 0 ? (
              <div
                className="rounded-[16px] border p-12 text-center"
                style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
              >
                <p className="font-editorial text-2xl font-bold" style={{ color: "var(--ink)" }}>
                  {activeTab === "following" ? "Your Following feed is quiet" : "Welcome to Bahumukh"}
                </p>
                <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
                  {activeTab === "following"
                    ? "Follow writers in Discover to see their Articles and Thoughts here."
                    : "Share a 500-char Thought above, post a 6-hour Moment, or publish your first Article."}
                </p>
                <div className="mt-5 flex justify-center gap-3">
                  <Link
                    href="/explore"
                    className="spring-press rounded-full border px-4 py-2 text-xs font-semibold"
                    style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
                  >
                    Discover People
                  </Link>
                  <Link
                    href="/write"
                    className="spring-press rounded-full px-4 py-2 text-xs font-semibold"
                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
                  >
                    Write Article
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {thoughts.map((th) => (
                  <ThoughtCard key={`t-${th.id}`} thought={th} onRefresh={loadFeed} />
                ))}
                {articles.map((post) => (
                  <PostCard key={`a-${post.id}`} post={post} />
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* ================================================================
          RIGHT DISCOVERY RAIL (Stitch 320px Sticky Rail)
          ================================================================ */}
      <aside className="sticky top-6 hidden h-fit flex-col gap-6 xl:flex" aria-label="Discovery rail">
        {/* Rounded-Full Search */}
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--ink-muted)" }}
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search writers, niches, languages..."
            className="w-full rounded-full border py-2.5 pl-10 pr-4 text-[13px] outline-none focus:ring-2 focus:ring-[var(--accent)]"
            style={{
              backgroundColor: "var(--surface-muted)",
              borderColor: "var(--border)",
              color: "var(--ink)",
            }}
          />
        </form>

        {/* Discover People Card */}
        <section
          className="flex flex-col gap-4 rounded-[16px] border p-4"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold" style={{ color: "var(--ink)" }}>
              Discover People
            </h2>
            <Link
              href="/explore"
              className="text-[12px] font-medium hover:underline"
              style={{ color: "var(--accent)" }}
            >
              See all
            </Link>
          </div>

          {people.length === 0 ? (
            <p className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
              Writers who join Bahumukh will appear here to follow.
            </p>
          ) : (
            <div className="flex flex-col gap-3.5">
              {people.map((person) => (
                <div key={person.id} className="flex items-center justify-between gap-2">
                  <Link href={`/u/${person.username}`} className="flex min-w-0 items-center gap-2.5">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold"
                      style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
                    >
                      {person.avatar_url ? (
                        <img src={person.avatar_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        getInitials(person.display_name)
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold" style={{ color: "var(--ink)" }}>
                        {person.display_name}
                      </p>
                      <p className="truncate text-[12px]" style={{ color: "var(--ink-muted)" }}>
                        /u/{person.username}
                      </p>
                    </div>
                  </Link>
                  <FollowButton targetProfileId={person.id} initialFollowing={person.is_following} compact />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Trending Articles Card */}
        <section
          className="flex flex-col gap-4 rounded-[16px] border p-4"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <h2 className="text-[16px] font-semibold" style={{ color: "var(--ink)" }}>
            Trending Articles
          </h2>

          {trending.length === 0 ? (
            <p className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
              Publish your first long-form Article to see it trend here.
            </p>
          ) : (
            <div className="flex flex-col divide-y" style={{ borderColor: "var(--border)" }}>
              {trending.map((post) => (
                <Link
                  key={post.id}
                  href={`/post/${post.slug}`}
                  className="group flex flex-col gap-1 py-3 first:pt-0 last:pb-0"
                >
                  <span
                    className="text-[11px] font-medium"
                    style={{ color: "var(--accent)" }}
                  >
                    {post.category?.name || "Essay"} · {getLanguageLabel(post.language)}
                  </span>
                  <h3
                    className="font-editorial text-[16px] font-semibold leading-snug group-hover:underline"
                    style={{ color: "var(--ink)" }}
                  >
                    {post.title}
                  </h3>
                  <span
                    className="font-mono text-[11px] tabular-nums"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    {post.reading_time_minutes} min read
                    {post.audio_url ? " · Audio" : ""}
                    {post.is_anonymous ? " · Pseudonymous" : ""}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Reading Topics / Tags */}
        {tags.length > 0 && (
          <section
            className="flex flex-col gap-3 rounded-[16px] border p-4"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
            }}
          >
            <div className="flex items-center gap-1.5">
              <Flame className="h-4 w-4" style={{ color: "var(--accent)" }} />
              <h2 className="text-[14px] font-semibold" style={{ color: "var(--ink)" }}>
                Popular Topics
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => updateParams({ tag: activeTag === tag.slug ? null : tag.slug, tab: "articles" })}
                  className="spring-press rounded-full px-2.5 py-1 text-[11px] font-medium"
                  style={{
                    backgroundColor: activeTag === tag.slug ? "var(--accent-soft)" : "var(--surface-container)",
                    color: activeTag === tag.slug ? "var(--accent-ink)" : "var(--ink-secondary)",
                  }}
                >
                  #{tag.name}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Regional Editions quick selector (also visible on xl rail) */}
        <section
          className="rounded-[16px] border p-4"
          style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent)" }}>
            Multilingual Stream
          </p>
          <p className="mt-1 text-[12px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            Switch languages anytime from the left rail:{" "}
            {LANGUAGES.filter((l) => l.code !== "en").map((l) => l.native).join(" · ")}.
          </p>
        </section>
      </aside>
    </div>
  );
}
