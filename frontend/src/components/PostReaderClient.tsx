"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Calendar, Clock, Edit3, ShieldCheck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { PostDetail } from "@/lib/types";
import { getLanguageLabel } from "@/lib/languages";
import { useAuth } from "@/components/AuthProvider";
import { RichContentRenderer } from "@/components/RichContentRenderer";
import { AudioCompanionPlayer } from "@/components/AudioCompanionPlayer";
import { SponsorCard } from "@/components/SponsorCard";
import { AuthorSubscribeCard } from "@/components/AuthorSubscribeCard";
import { EngagementBar } from "@/components/EngagementBar";
import { CommentSection } from "@/components/CommentSection";
import { PostCard } from "@/components/PostCard";
import { NewsletterCard } from "@/components/NewsletterCard";
import { formatDate, getInitials } from "@/lib/utils";

export function PostReaderClient({ slug }: { slug: string }) {
  const router = useRouter();
  const { user, accessToken } = useAuth();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [views, setViews] = useState(0);
  const [commentsCount, setCommentsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let alive = true;
    setLoading(true);
    setErrorMsg(null);

    api
      .getPost(slug, accessToken)
      .then((detail) => {
        if (!alive) return;
        setPost(detail);
        setViews(detail.views_count);
        setCommentsCount(detail.comments_count);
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
        setErrorMsg(err instanceof ApiError ? err.message : "Story not found.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [slug, accessToken]);

  if (loading) {
    return (
      <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="h-8 w-32 animate-pulse rounded-full" style={{ backgroundColor: "var(--surface-muted)" }} />
        <div className="mt-6 h-14 w-full animate-pulse rounded-xl" style={{ backgroundColor: "var(--surface-muted)" }} />
        <div className="mt-4 h-72 w-full animate-pulse rounded-2xl" style={{ backgroundColor: "var(--surface-muted)" }} />
      </article>
    );
  }

  if (!post || errorMsg) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="font-editorial text-4xl font-medium" style={{ color: "var(--ink)" }}>
          Story unavailable
        </h1>
        <p className="mt-3 text-sm" style={{ color: "var(--ink-muted)" }}>
          {errorMsg || "This article may have been removed or is still an unpublished draft."}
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

  const isAnon = post.is_anonymous || post.author.is_anonymous;
  const isOwner = !isAnon && user?.id === post.author.id;
  const extraGallery = (post.photo_urls || []).filter((u) => u && u !== post.cover_image_url);

  const AuthorWrapper = ({ children, className }: { children: React.ReactNode; className?: string }) =>
    isAnon ? (
      <div className={className}>{children}</div>
    ) : (
      <Link href={`/u/${post.author.username}`} className={className}>
        {children}
      </Link>
    );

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

          {isOwner && (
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
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider">
            {post.category && (
              <Link
                href={`/?category=${post.category.slug}`}
                className="hover:underline"
                style={{ color: post.category.accent_color }}
              >
                {post.category.name}
              </Link>
            )}
            {post.language !== "en" && (
              <span
                className="rounded-full border px-2 py-0.5 text-[11px] font-medium normal-case"
                style={{ borderColor: "var(--border)", color: "var(--ink-secondary)" }}
              >
                {getLanguageLabel(post.language)}
              </span>
            )}
            {post.status === "draft" && (
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-amber-700 dark:text-amber-300">
                Draft Preview
              </span>
            )}
            {post.moderation_status === "flagged" && (
              <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-red-700 dark:text-red-300">
                Under review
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
            <AuthorWrapper className="flex items-center gap-3">
              {post.author.avatar_url && !isAnon ? (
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
                  {isAnon ? (
                    <ShieldCheck className="h-5 w-5" style={{ color: "var(--accent)" }} />
                  ) : (
                    getInitials(post.author.display_name)
                  )}
                </div>
              )}
              <div>
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold" style={{ color: "var(--ink)" }}>
                  <span>{post.author.display_name}</span>
                  {(post.verified_role_badge || post.author.verified_role_badge) && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
                    >
                      <ShieldCheck className="h-3 w-3" />
                      {post.verified_role_badge || post.author.verified_role_badge}
                    </span>
                  )}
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
            </AuthorWrapper>
          </div>
        </header>

        {/* Engagement bar + Report button */}
        <div className="mt-7">
          <EngagementBar
            postId={post.id}
            postTitle={post.title}
            initialLikes={post.likes_count}
            initialLiked={post.liked_by_me}
            initialBookmarked={post.bookmarked_by_me}
            commentsCount={commentsCount}
            viewsCount={views}
          />
        </div>

        {/* Audio Companion Player */}
        {post.audio_url && (
          <div className="mt-7">
            <AudioCompanionPlayer
              src={post.audio_url}
              durationSeconds={post.audio_duration_seconds}
            />
          </div>
        )}

        {/* Cover */}
        {post.cover_image_url && (
          <figure className="mt-8 overflow-hidden rounded-2xl border" style={{ borderColor: "var(--border)" }}>
            <img src={post.cover_image_url} alt={post.title} className="max-h-[520px] w-full object-cover" />
          </figure>
        )}

        {/* Body (Tiptap HTML or legacy Markdown) */}
        <div className="mt-10">
          <RichContentRenderer content={post.content} format={post.content_format} />
        </div>

        {/* Additional Gallery Photos (up to 4 total) */}
        {extraGallery.length > 0 && (
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {extraGallery.map((url, i) => (
              <img
                key={url}
                src={url}
                alt={`${post.title} photo ${i + 2}`}
                className="h-60 w-full rounded-2xl border object-cover"
                style={{ borderColor: "var(--border)" }}
              />
            ))}
          </div>
        )}

        {/* Sponsor Section */}
        {(post.sponsor_name || post.sponsor_description || post.sponsor_image_url) && (
          <div className="mt-12">
            <SponsorCard
              name={post.sponsor_name}
              description={post.sponsor_description}
              url={post.sponsor_url}
              imageUrl={post.sponsor_image_url}
              ctaLabel={post.sponsor_cta_label}
            />
          </div>
        )}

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
          {post.author.avatar_url && !isAnon ? (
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
              {isAnon ? (
                <ShieldCheck className="h-7 w-7" style={{ color: "var(--accent)" }} />
              ) : (
                getInitials(post.author.display_name)
              )}
            </div>
          )}
          <div className="flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
              {isAnon ? "Published pseudonymously by" : "Written by"}
            </p>
            {isAnon ? (
              <p className="font-editorial mt-0.5 text-2xl font-medium" style={{ color: "var(--ink)" }}>
                {post.author.display_name}
              </p>
            ) : (
              <Link
                href={`/u/${post.author.username}`}
                className="font-editorial mt-0.5 block text-2xl font-medium hover:text-[var(--accent)]"
                style={{ color: "var(--ink)" }}
              >
                {post.author.display_name}
              </Link>
            )}
            <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--ink-muted)" }}>
              {post.author.bio || "Contributor at Bahumukh."}
            </p>
          </div>
        </div>

        {/* Author-owned newsletter subscribe OR platform newsletter */}
        <div className="mt-8">
          {!isAnon ? (
            <AuthorSubscribeCard
              username={post.author.username}
              displayName={post.author.display_name}
            />
          ) : (
            <NewsletterCard />
          )}
        </div>

        {/* Comments */}
        <CommentSection postId={post.id} onCountChange={setCommentsCount} />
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
