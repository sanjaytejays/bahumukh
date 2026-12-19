"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Flame,
  Headphones,
  MessageSquare,
  PenLine,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { social } from "@/lib/social";
import type { AuthorSummary, Category, LanguageCode, PostSort, PostSummary, Tag, ThoughtItem } from "@/lib/types";
import { LANGUAGES } from "@/lib/languages";
import { PostCard } from "@/components/PostCard";
import { MomentsBar } from "@/components/MomentsBar";
import { ThoughtComposer } from "@/components/ThoughtComposer";
import { ThoughtCard } from "@/components/ThoughtCard";
import { FollowButton } from "@/components/FollowButton";
import { NewsletterCard } from "@/components/NewsletterCard";
import { useAuth } from "./AuthProvider";
import { getInitials } from "@/lib/utils";
import { useSearchParams, useRouter } from "next/navigation";

type FeedTab = "foryou" | "following" | "articles" | "thoughts";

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
    api.listTags().then((t) => setTags(t.slice(0, 14))).catch(() => {});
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

  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-28 pt-6 sm:px-6 md:pb-12">
      {/* 6-Hour Ephemeral Moments Strip */}
      <MomentsBar />

      {apiError && (
        <div className="mb-6 rounded-[10px] border border-amber-400/50 bg-amber-500/10 px-5 py-4 text-sm text-amber-900 dark:text-amber-200">
          {apiError}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Main Social Stream */}
        <div className="space-y-6 lg:col-span-8">
          {/* Feed Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-1" style={{ borderColor: "var(--border)" }}>
            <div className="flex items-center gap-5">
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
                    onClick={() => updateParams({ tab: t.id === "foryou" ? null : t.id })}
                    className="-mb-1.5 border-b-2 pb-2.5 text-sm font-semibold transition-colors"
                    style={{
                      borderColor: active ? "var(--accent)" : "transparent",
                      color: active ? "var(--ink)" : "var(--ink-muted)",
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <Link
              href="/write"
              className="inline-flex items-center gap-1.5 rounded-[6px] px-3.5 py-1.5 text-xs font-semibold"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
            >
              <PenLine className="h-3.5 w-3.5" /> Write Article
            </Link>
          </div>

          {/* Inline Thought Composer */}
          {activeTab !== "articles" && <ThoughtComposer onPosted={loadFeed} />}

          {/* Search + Language & Niche Filters */}
          <div className="space-y-3">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "var(--ink-muted)" }} />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search Articles, Thoughts, post-mortems, UPSC..."
                className="w-full rounded-[6px] border py-2 pl-10 pr-20 text-sm outline-none focus:border-[var(--accent)]"
                style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", color: "var(--ink)" }}
              />
              {activeQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    updateParams({ q: null });
                  }}
                  className="absolute right-14 top-1/2 -translate-y-1/2 p-1 opacity-60 hover:opacity-100"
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
                className="rounded-full border px-2.5 py-1 text-[11px] font-medium"
                style={{
                  borderColor: !activeLanguage ? "var(--ink)" : "var(--border)",
                  backgroundColor: !activeLanguage ? "var(--ink)" : "var(--surface)",
                  color: !activeLanguage ? "var(--bg)" : "var(--ink-secondary)",
                }}
              >
                All languages
              </button>
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => updateParams({ lang: activeLanguage === l.code ? null : l.code })}
                  className="rounded-full border px-2.5 py-1 text-[11px] font-medium"
                  style={{
                    borderColor: activeLanguage === l.code ? "var(--teal)" : "var(--border)",
                    backgroundColor: activeLanguage === l.code ? "var(--teal-soft)" : "var(--surface)",
                    color: activeLanguage === l.code ? "var(--teal-ink)" : "var(--ink-secondary)",
                  }}
                >
                  {l.native}
                </button>
              ))}
              {activeTab !== "thoughts" && (
                <>
                  <button
                    type="button"
                    onClick={() => updateParams({ anon: activeAnon ? null : "1" })}
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium"
                    style={{
                      borderColor: activeAnon ? "var(--teal)" : "var(--border)",
                      backgroundColor: activeAnon ? "var(--teal-soft)" : "var(--surface)",
                      color: activeAnon ? "var(--teal-ink)" : "var(--ink-secondary)",
                    }}
                  >
                    <ShieldCheck className="h-3 w-3" /> Pseudonymous
                  </button>
                  <button
                    type="button"
                    onClick={() => updateParams({ audio: activeAudio ? null : "1" })}
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium"
                    style={{
                      borderColor: activeAudio ? "var(--teal)" : "var(--border)",
                      backgroundColor: activeAudio ? "var(--teal-soft)" : "var(--surface)",
                      color: activeAudio ? "var(--teal-ink)" : "var(--ink-secondary)",
                    }}
                  >
                    <Headphones className="h-3 w-3" /> Audio Note
                  </button>
                </>
              )}
            </div>

            {activeTab !== "thoughts" && (
              <div className="flex flex-wrap gap-1.5">
                {categories.slice(0, 10).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => updateParams({ category: activeCategory === cat.slug ? null : cat.slug })}
                    className="rounded-full px-3 py-1 text-[11px] font-medium"
                    style={{
                      backgroundColor: activeCategory === cat.slug ? cat.accent_color : "var(--surface-muted)",
                      color: activeCategory === cat.slug ? "#fff" : "var(--ink-secondary)",
                    }}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Stream Results */}
          {loading ? (
            <div className="space-y-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-44 animate-pulse rounded-[10px]" style={{ backgroundColor: "var(--surface-muted)" }} />
              ))}
            </div>
          ) : activeTab === "thoughts" ? (
            thoughts.length === 0 ? (
              <div className="rounded-[10px] border p-12 text-center text-sm" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", color: "var(--ink-muted)" }}>
                <MessageSquare className="mx-auto mb-2 h-8 w-8 opacity-40" />
                No Thoughts yet — post the first one above!
              </div>
            ) : (
              <div className="space-y-4">
                {thoughts.map((th) => (
                  <ThoughtCard key={th.id} thought={th} onRefresh={loadFeed} />
                ))}
              </div>
            )
          ) : activeTab === "articles" ? (
            articles.length === 0 ? (
              <div className="rounded-[10px] border p-12 text-center text-sm" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", color: "var(--ink-muted)" }}>
                No Articles match these filters yet.
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                {articles.map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </div>
            )
          ) : (
            /* Unified For You / Following Stream */
            <div className="space-y-5">
              {thoughts.length === 0 && articles.length === 0 ? (
                <div className="rounded-[10px] border p-12 text-center" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
                  <p className="font-editorial text-2xl font-bold" style={{ color: "var(--ink)" }}>
                    {activeTab === "following" ? "Your Following feed is quiet" : "Welcome to Bahumukh"}
                  </p>
                  <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
                    {activeTab === "following"
                      ? "Follow people in Discover to see their Articles and Thoughts here."
                      : "Share a quick Thought above, post a 6-hour Moment, or write your first long-form Article."}
                  </p>
                  <div className="mt-5 flex justify-center gap-3">
                    <Link
                      href="/explore"
                      className="rounded-[6px] border px-4 py-2 text-xs font-semibold"
                      style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
                    >
                      Discover People
                    </Link>
                    <Link
                      href="/write"
                      className="rounded-[6px] px-4 py-2 text-xs font-semibold"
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
                  {articles.length > 0 && (
                    <>
                      <div className="flex items-center justify-between pt-2">
                        <h3 className="font-editorial text-2xl font-bold" style={{ color: "var(--ink)" }}>
                          Featured Articles
                        </h3>
                        <button
                          type="button"
                          onClick={() => updateParams({ tab: "articles" })}
                          className="text-xs font-semibold hover:underline"
                          style={{ color: "var(--accent)" }}
                        >
                          View all →
                        </button>
                      </div>
                      <div className="grid gap-5 sm:grid-cols-2">
                        {articles.map((post) => (
                          <PostCard key={`a-${post.id}`} post={post} />
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Social Sidebar */}
        <aside className="space-y-6 lg:col-span-4">
          {/* Who to Follow */}
          <div className="rounded-[10px] border p-5" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4" style={{ color: "var(--teal)" }} />
                <h3 className="font-editorial text-lg font-bold" style={{ color: "var(--ink)" }}>
                  Who to Follow
                </h3>
              </div>
              <Link href="/explore" className="text-xs font-medium hover:underline" style={{ color: "var(--accent)" }}>
                See all
              </Link>
            </div>
            {people.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                Invite writers &amp; friends to follow them here.
              </p>
            ) : (
              <div className="space-y-3">
                {people.map((person) => (
                  <div key={person.id} className="flex items-center justify-between gap-2">
                    <Link href={`/u/${person.username}`} className="flex min-w-0 items-center gap-2.5">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold"
                        style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
                      >
                        {person.avatar_url ? (
                          <img src={person.avatar_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          getInitials(person.display_name)
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold" style={{ color: "var(--ink)" }}>{person.display_name}</p>
                        <p className="truncate text-xs" style={{ color: "var(--ink-muted)" }}>@{person.username}</p>
                      </div>
                    </Link>
                    <FollowButton targetProfileId={person.id} initialFollowing={person.is_following} compact />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Trending Articles */}
          {trending.length > 0 && (
            <div className="rounded-[10px] border p-5" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="mb-3 flex items-center gap-2">
                <TrendingUp className="h-4 w-4" style={{ color: "var(--accent)" }} />
                <h3 className="font-editorial text-lg font-bold" style={{ color: "var(--ink)" }}>
                  Trending Articles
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
            <div className="rounded-[10px] border p-5" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="mb-3 flex items-center gap-2">
                <Flame className="h-4 w-4" style={{ color: "var(--accent)" }} />
                <h3 className="font-editorial text-lg font-bold" style={{ color: "var(--ink)" }}>
                  Topics
                </h3>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => updateParams({ tag: activeTag === tag.slug ? null : tag.slug, tab: "articles" })}
                    className="rounded-full border px-2.5 py-1 text-xs font-medium hover:border-[var(--accent)]"
                    style={{
                      borderColor: activeTag === tag.slug ? "var(--accent)" : "var(--border)",
                      color: activeTag === tag.slug ? "var(--accent)" : "var(--ink-secondary)",
                    }}
                  >
                    #{tag.name}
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
