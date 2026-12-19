"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, FileText, Globe, Heart, Mail, Users } from "lucide-react";
import { api } from "@/lib/api";
import { social } from "@/lib/social";
import type { FollowCounts, PostSummary, Profile, ThoughtItem } from "@/lib/types";
import { PostCard } from "@/components/PostCard";
import { ThoughtCard } from "@/components/ThoughtCard";
import { FollowButton } from "@/components/FollowButton";
import { AuthorSubscribeCard } from "@/components/AuthorSubscribeCard";
import { formatCompactNumber, getInitials } from "@/lib/utils";

export function AuthorProfileClient({ username }: { username: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [thoughts, setThoughts] = useState<ThoughtItem[]>([]);
  const [tab, setTab] = useState<"articles" | "thoughts">("articles");
  const [followCounts, setFollowCounts] = useState<FollowCounts>({ followers: 0, following: 0 });
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [p, list, thList] = await Promise.all([
        api.getProfile(username),
        api.listPosts({ author: username, page_size: 24 }),
        social.listThoughts({ authorUsername: username, limit: 30 }),
      ]);
      setProfile(p);
      setPosts(list.items);
      setThoughts(thList);
      const [fc, fol] = await Promise.all([
        social.getFollowCounts(p.id),
        social.isFollowing(p.id),
      ]);
      setFollowCounts(fc);
      setIsFollowing(fol);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!username) return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <div className="h-44 animate-pulse rounded-[10px]" style={{ backgroundColor: "var(--surface-muted)" }} />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="font-editorial text-4xl font-bold" style={{ color: "var(--ink)" }}>
          Member not found
        </h1>
        <Link
          href="/"
          className="mt-6 inline-block rounded-[6px] px-5 py-2.5 text-sm font-medium"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
        >
          Explore feed
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div
        className="folio-frame flex flex-col items-start gap-6 rounded-[10px] p-8 sm:flex-row sm:items-center"
        style={{ backgroundColor: "var(--surface)" }}
      >
        {profile.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt={profile.display_name}
            className="h-24 w-24 shrink-0 rounded-full object-cover"
          />
        ) : (
          <div
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full font-editorial text-3xl font-bold"
            style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
          >
            {getInitials(profile.display_name)}
          </div>
        )}

        <div className="flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-editorial text-4xl font-bold" style={{ color: "var(--ink)" }}>
                {profile.display_name}
              </h1>
              <p className="text-sm" style={{ color: "var(--ink-muted)" }}>
                @{profile.username}
              </p>
            </div>
            <FollowButton
              targetProfileId={profile.id}
              initialFollowing={isFollowing}
              onChange={(next) =>
                setFollowCounts((prev) => ({
                  ...prev,
                  followers: Math.max(0, prev.followers + (next ? 1 : -1)),
                }))
              }
            />
          </div>

          {profile.bio && (
            <p className="mt-3 max-w-2xl text-base leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              {profile.bio}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-5 text-xs font-medium tabular-nums" style={{ color: "var(--ink-muted)" }}>
            <span className="inline-flex items-center gap-1.5" style={{ color: "var(--ink)" }}>
              <Users className="h-3.5 w-3.5" style={{ color: "var(--teal)" }} />
              <strong>{followCounts.followers}</strong> Followers · <strong>{followCounts.following}</strong> Following
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" /> {profile.posts_count} Articles
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5" /> {formatCompactNumber(profile.total_views)} views
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5" /> {formatCompactNumber(profile.total_likes)} likes
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" /> Reader list
            </span>
            {profile.website_url && (
              <a
                href={profile.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:underline"
                style={{ color: "var(--accent)" }}
              >
                <Globe className="h-3.5 w-3.5" /> Website
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="mt-8">
        <AuthorSubscribeCard username={profile.username} displayName={profile.display_name} />
      </div>

      {/* Tabs: Articles / Thoughts */}
      <div className="mt-10 flex gap-6 border-b" style={{ borderColor: "var(--border)" }}>
        <button
          type="button"
          onClick={() => setTab("articles")}
          className="-mb-px border-b-2 pb-3 text-sm font-semibold"
          style={{ borderColor: tab === "articles" ? "var(--accent)" : "transparent", color: tab === "articles" ? "var(--ink)" : "var(--ink-muted)" }}
        >
          Articles ({posts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("thoughts")}
          className="-mb-px border-b-2 pb-3 text-sm font-semibold"
          style={{ borderColor: tab === "thoughts" ? "var(--accent)" : "transparent", color: tab === "thoughts" ? "var(--ink)" : "var(--ink-muted)" }}
        >
          Thoughts ({thoughts.length})
        </button>
      </div>

      <div className="mt-6">
        {tab === "articles" ? (
          posts.length === 0 ? (
            <p className="py-10 text-sm" style={{ color: "var(--ink-muted)" }}>No public Articles yet.</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {posts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          )
        ) : thoughts.length === 0 ? (
          <p className="py-10 text-sm" style={{ color: "var(--ink-muted)" }}>No public Thoughts yet.</p>
        ) : (
          <div className="space-y-4">
            {thoughts.map((th) => (
              <ThoughtCard key={th.id} thought={th} onRefresh={load} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
