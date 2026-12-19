"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Calendar, Clock, Edit3 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { PostDetail } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { EngagementBar } from "@/components/EngagementBar";
import { CommentSection } from "@/components/CommentSection";
import { PostCard } from "@/components/PostCard";
import { NewsletterCard } from "@/components/NewsletterCard";
import { formatDate, getInitials } from "@/lib/utils";

export default function PostDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { user, accessToken } = useAuth();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [views, setViews] = useState(0);
  const [commentsCount, setCommentsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const slug = params?.slug;
    if (!slug) return;
    let alive = true;
    setLoading(true);
    setNotFound(false);

    api
      .getPost(slug, accessToken)
      .then((detail) => {
        if (!alive) return;
        setPost(detail);
        setViews(detail.views_count);
        setCommentsCount(detail.comments_count);
        // Fire-and-forget view counter for published posts
        if (detail.status === "published") {
          api
            .incrementView(detail.id)
            .then((v) => {
              if (alive) setViews(v.views_count);
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (!alive) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [params?.slug, accessToken]);

  if (loading) {
    return (
      <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="h-8 w-32 animate-pulse rounded-full" style={{ backgroundColor: "var(--surface-muted)" }} />
        <div className="mt-6 h-14 w-full animate-pulse rounded-xl" style={{ backgroundColor: "var(--surface-muted)" }} />
        <div className="mt-4 h-72 w-full animate-pulse rounded-2xl" style={{ backgroundColor: "var(--surface-muted)" }} />
      </article>
    );
  }

  if (notFound || !post) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="font-editorial text-4xl font-medium" style={{ color: "var(--ink)" }}>
          Story not found
        </h1>
        <p className="mt-3 text-sm" style={{ color: "var(--ink-muted)" }}>
          This article may have been moved or is still an unpublished draft.
        </p>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="mt-6 rounded-full px-5 py-2.5 text-sm font-medium text-white"
          style={{ backgroundColor: "var(--accent)" }}
        >
          Return to Bahumukh
        </button>
      </div>
    );
  }

  const isAuthor = user?.id === post.author.id;

  return (
    <div className="pb-12">
      <article className="mx-auto max-w-3xl px-4 pt-10 sm:px-6 sm:pt-14">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium transition-colors hover:text-[var(--ink)]"
            style={{ color: "var(--ink-muted)" }}
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All stories
          </Link>

          {isAuthor && (
            <Link
              href={`/edit/${post.id}`}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--surface-muted)]"
              style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
            >
              <Edit3 className="h-3.5 w-3.5" /> Edit story
            </Link>
          )}
        </div>

        {/* Header */}
        <header className="mt-7">
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold uppercase tracking-wider">
            {post.category && (
              <Link
                href={`/?category=${post.category.slug}`}
                className="hover:underline"
                style={{ color: post.category.accent_color }}
              >
                {post.category.name}
              </Link>
            )}
            {post.status === "draft" && (
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-amber-700 dark:text-amber-300">
                Draft Preview
              </span>
            )}
          </div>

          <h1
            className="font-editorial mt-3 text-4xl font-medium leading-[1.12] tracking-tight sm:text-5xl"
            style={{ color: "var(--ink)" }}
          >
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="font-editorial mt-4 text-xl leading-relaxed opacity-85" style={{ color: "var(--ink-secondary)" }}>
              {post.excerpt}
            </p>
          )}

          {/* Author & meta */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <Link href={`/profile/${post.author.username}`} className="flex items-center gap-3">
              {post.author.avatar_url ? (
                <img
                  src={post.author.avatar_url}
                  alt={post.author.display_name}
                  className="h-11 w-11 rounded-full object-cover"
                />
              ) : (
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-full text-sm font-semibold"
                  style={{ backgroundColor: "var(--surface-muted)", color: "var(--ink)" }}
                >
                  {getInitials(post.author.display_name)}
                </div>
              )}
              <div>
                <p className="text-sm font-semibold" style={{ color: "var(--ink)" }}>
                  {post.author.display_name}
                </p>
                <p className="flex items-center gap-2 text-xs" style={{ color: "var(--ink-muted)" }}>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> {formatDate(post.published_at || post.created_at)}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {post.reading_time_minutes} min read
                  </span>
                </p>
              </div>
            </Link>
          </div>
        </header>

        {/* Engagement bar */}
        <div className="mt-7">
          <EngagementBar
            postId={post.id}
            initialLikes={post.likes_count}
            initialLiked={post.liked_by_me}
            initialBookmarked={post.bookmarked_by_me}
            commentsCount={commentsCount}
            viewsCount={views}
          />
        </div>

        {/* Cover */}
        {post.cover_image_url && (
          <figure className="mt-9 overflow-hidden rounded-2xl border" style={{ borderColor: "var(--border)" }}>
            <img src={post.cover_image_url} alt={post.title} className="max-h-[520px] w-full object-cover" />
          </figure>
        )}

        {/* Body */}
        <div className="mt-10">
          <MarkdownRenderer content={post.content} />
        </div>

        {/* Tags */}
        {post.tags.length > 0 && (
          <div className="mt-10 flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <Link
                key={tag.id}
                href={`/?tag=${tag.slug}`}
                className="rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                style={{ borderColor: "var(--border)", color: "var(--ink-secondary)" }}
              >
                #{tag.name}
              </Link>
            ))}
          </div>
        )}

        {/* Author bio card */}
        <div
          className="mt-12 flex flex-col gap-4 rounded-2xl border p-6 sm:flex-row sm:items-center"
          style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
        >
          {post.author.avatar_url ? (
            <img
              src={post.author.avatar_url}
              alt={post.author.display_name}
              className="h-16 w-16 shrink-0 rounded-full object-cover"
            />
          ) : (
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-lg font-semibold"
              style={{ backgroundColor: "var(--surface-muted)", color: "var(--ink)" }}
            >
              {getInitials(post.author.display_name)}
            </div>
          )}
          <div className="flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
              Written by
            </p>
            <Link
              href={`/profile/${post.author.username}`}
              className="font-editorial mt-0.5 block text-2xl font-medium hover:text-[var(--accent)]"
              style={{ color: "var(--ink)" }}
            >
              {post.author.display_name}
            </Link>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--ink-muted)" }}>
              {post.author.bio || "Contributor at Bahumukh."}
            </p>
          </div>
        </div>

        {/* Comments */}
        <CommentSection postId={post.id} onCountChange={setCommentsCount} />

        {/* Newsletter */}
        <div className="mt-14">
          <NewsletterCard />
        </div>
      </article>

      {/* Related stories */}
      {post.related_posts.length > 0 && (
        <section className="mx-auto mt-16 max-w-6xl border-t px-4 pt-12 sm:px-6" style={{ borderColor: "var(--border)" }}>
          <h2 className="font-editorial mb-6 text-3xl font-medium" style={{ color: "var(--ink)" }}>
            Continue reading
          </h2>
          <div className="grid gap-6 md:grid-cols-3">
            {post.related_posts.map((related) => (
              <PostCard key={related.id} post={related} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
