"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, FileText, Globe, Heart, Mail, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import type { PostSummary, Profile } from "@/lib/types";
import { PostCard } from "@/components/PostCard";
import { AuthorSubscribeCard } from "@/components/AuthorSubscribeCard";
import { formatCompactNumber, getInitials } from "@/lib/utils";

export function AuthorProfileClient({ username }: { username: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!username) return;
    setLoading(true);
    Promise.all([
      api.getProfile(username),
      api.listPosts({ author: username, page_size: 24 }),
    ])
      .then(([p, list]) => {
        setProfile(p);
        setPosts(list.items);
      })
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [username]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <div className="h-44 animate-pulse rounded-2xl" style={{ backgroundColor: "var(--surface-muted)" }} />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="font-editorial text-4xl font-medium" style={{ color: "var(--ink)" }}>
          Author not found
        </h1>
        <Link
          href="/"
          className="mt-6 inline-block rounded-full px-5 py-2.5 text-sm font-medium text-white"
          style={{ backgroundColor: "var(--accent)" }}
        >
          Explore stories
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div
        className="flex flex-col items-start gap-6 rounded-3xl border p-8 sm:flex-row sm:items-center"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        {profile.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt={profile.display_name}
            className="h-24 w-24 shrink-0 rounded-full object-cover"
          />
        ) : (
          <div
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full font-editorial text-3xl font-semibold"
            style={{ backgroundColor: "var(--surface-muted)", color: "var(--ink)" }}
          >
            {getInitials(profile.display_name)}
          </div>
        )}

        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-editorial text-4xl font-medium" style={{ color: "var(--ink)" }}>
              {profile.display_name}
            </h1>
            {profile.verified_role_badge && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
              >
                <ShieldCheck className="h-3.5 w-3.5" /> {profile.verified_role_badge}
              </span>
            )}
          </div>
          <p className="text-sm" style={{ color: "var(--ink-muted)" }}>
            @{profile.username}
          </p>
          {profile.bio && (
            <p className="mt-3 max-w-2xl text-base leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              {profile.bio}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-5 text-xs font-medium" style={{ color: "var(--ink-muted)" }}>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" /> {profile.posts_count} stories
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" /> {formatCompactNumber(profile.subscribers_count || 0)} subscribers
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5" /> {formatCompactNumber(profile.total_views)} views
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5" /> {formatCompactNumber(profile.total_likes)} likes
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

      {/* Author-owned newsletter subscribe */}
      <div className="mt-8">
        <AuthorSubscribeCard username={profile.username} displayName={profile.display_name} />
      </div>

      <h2 className="font-editorial mb-6 mt-12 text-3xl font-medium" style={{ color: "var(--ink)" }}>
        Published stories
      </h2>

      {posts.length === 0 ? (
        <p className="py-10 text-sm" style={{ color: "var(--ink-muted)" }}>
          No public stories yet.
        </p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
