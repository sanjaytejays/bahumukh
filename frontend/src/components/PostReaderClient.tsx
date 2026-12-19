"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Edit3, ShieldCheck } from "lucide-react";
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
import { FollowButton } from "@/components/FollowButton";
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
      <div className="flex flex-col gap-6 px-4 py-8 lg:px-0">
        <div className="h-8 w-32 animate-pulse rounded-full" style={{ backgroundColor: "var(--surface-container)" }} />
        <div className="h-64 w-full animate-pulse rounded-[24px]" style={{ backgroundColor: "var(--surface-container)" }} />
        <div className="h-20 w-full animate-pulse rounded-[16px]" style={{ backgroundColor: "var(--surface-container)" }} />
      </div>
    );
  }

  if (!post || errorMsg) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="font-editorial text-4xl font-bold" style={{ color: "var(--ink)" }}>
          Article unavailable
        </h1>
        <p className="mt-3 text-sm" style={{ color: "var(--ink-muted)" }}>
          {errorMsg || "This article may have been removed or is still an unpublished draft."}
        </p>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="spring-press mt-6 rounded-full px-5 py-2.5 text-sm font-semibold"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
        >
          Back to Feed
        </button>
      </div>
    );
  }

  const isAnon = post.is_anonymous || post.author.is_anonymous;
  const isOwner = !isAnon && user?.id === post.author.id;

  // Deduplicate cover + photo_urls for Stitch 4-Photo Bento Grid
  const allPhotos: string[] = [];
  if (post.cover_image_url) allPhotos.push(post.cover_image_url);
  for (const u of post.photo_urls || []) {
    if (u && !allPhotos.includes(u) && allPhotos.length < 4) allPhotos.push(u);
  }

  const hasSponsor = Boolean(post.sponsor_name || post.sponsor_description || post.sponsor_image_url);

  const AuthorWrapper = ({ children, className }: { children: React.ReactNode; className?: string }) =>
    isAnon ? (
      <div className={className}>{children}</div>
    ) : (
      <Link href={`/u/${post.author.username}`} className={className}>
        {children}
      </Link>
    );

  return (
    <div className="flex w-full max-w-[960px] flex-col gap-6 px-4 py-6 lg:px-0">
      {/* Contextual Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold transition-colors hover:text-[var(--accent)]"
          style={{ color: "var(--ink-secondary)" }}
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Feed</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {post.category && (
            <Link
              href={`/?category=${post.category.slug}`}
              className="rounded-full px-3.5 py-1 text-[12px] font-semibold"
              style={{
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent-ink)",
              }}
            >
              {post.category.name}
            </Link>
          )}
          <span
            className="rounded-full px-3.5 py-1 text-[12px] font-medium"
            style={{
              backgroundColor: "var(--surface-container)",
              color: "var(--ink-secondary)",
            }}
          >
            {getLanguageLabel(post.language)}
          </span>
          {post.status === "draft" && (
            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-[12px] font-semibold text-amber-700 dark:text-amber-300">
              Draft Preview
            </span>
          )}
          {post.moderation_status === "flagged" && (
            <span className="rounded-full bg-red-500/15 px-3 py-1 text-[12px] font-semibold text-red-700 dark:text-red-300">
              Under review
            </span>
          )}
          {isOwner && (
            <Link
              href={`/edit/${post.id}`}
              className="spring-press inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold hover:bg-[var(--surface-muted)]"
              style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
            >
              <Edit3 className="h-3.5 w-3.5" /> Edit
            </Link>
          )}
        </div>
      </div>

      {/* ================================================================
          SCULPTURAL ABYSSAL TEAL EDITORIAL MASTHEAD (Stitch Reader Hero)
          ================================================================ */}
      <header
        className="animate-card-enter flex flex-col gap-6 rounded-[24px] p-6 sm:p-8 lg:p-10"
        style={{
          backgroundColor: "var(--accent-container)",
          color: "#8FD3D0",
          boxShadow: "var(--ambient-shadow)",
        }}
      >
        <div className="flex flex-col gap-3">
          <span className="font-mono text-[12px] font-medium uppercase tracking-wider opacity-90">
            Essay · {post.reading_time_minutes} min read · {formatDate(post.published_at || post.created_at)}
          </span>
          <h1 className="font-editorial text-[30px] font-bold leading-[1.18] tracking-[-0.02em] text-white sm:text-[42px]">
            {post.title}
          </h1>
          {post.excerpt && (
            <p className="max-w-prose text-[16px] leading-[1.6] text-white/90 sm:text-[17px]">
              {post.excerpt}
            </p>
          )}
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-4 border-t pt-5"
          style={{ borderColor: "rgba(143, 211, 208, 0.25)" }}
        >
          <AuthorWrapper className="flex items-center gap-3">
            {post.author.avatar_url && !isAnon ? (
              <img
                src={post.author.avatar_url}
                alt={post.author.display_name}
                className="h-11 w-11 shrink-0 rounded-full border border-[#8FD3D0]/40 object-cover"
              />
            ) : (
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                style={{ backgroundColor: "rgba(255,255,255,0.16)", color: "#FFFFFF" }}
              >
                {isAnon ? <ShieldCheck className="h-5 w-5" /> : getInitials(post.author.display_name)}
              </div>
            )}
            <div>
              <p className="flex items-center gap-2 text-[16px] font-semibold text-white">
                <span>{post.author.display_name}</span>
                {isAnon && (
                  <span className="rounded-full bg-[#7B452A] px-2 py-0.5 text-[10px] font-semibold text-[#FFB695]">
                    Pseudonymous
                  </span>
                )}
              </p>
              <p className="text-[13px] opacity-90">
                {isAnon ? "Protected contributor" : `/u/${post.author.username}`}
              </p>
            </div>
          </AuthorWrapper>

          {!isAnon && !isOwner && (
            <FollowButton targetProfileId={post.author.id} initialFollowing={false} />
          )}
        </div>
      </header>

      {/* Audio Companion Waveform Player */}
      {post.audio_url && (
        <AudioCompanionPlayer
          src={post.audio_url}
          durationSeconds={post.audio_duration_seconds}
          label="Audio Companion · Author's Voice Note"
        />
      )}

      {/* Max 4-Photo Editorial Bento Grid (matches Stitch 12-col layout) */}
      {allPhotos.length === 1 && (
        <figure className="overflow-hidden rounded-[16px] border" style={{ borderColor: "var(--border)" }}>
          <img src={allPhotos[0]} alt={post.title} className="max-h-[460px] w-full object-cover" />
        </figure>
      )}
      {allPhotos.length === 2 && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {allPhotos.map((u, i) => (
            <img key={u} src={u} alt={`${post.title} ${i + 1}`} className="h-64 w-full rounded-[16px] object-cover" />
          ))}
        </div>
      )}
      {allPhotos.length === 3 && (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <img src={allPhotos[0]} alt={post.title} className="h-72 w-full rounded-[16px] object-cover md:col-span-7" />
          <div className="grid grid-rows-2 gap-2.5 md:col-span-5">
            <img src={allPhotos[1]} alt={`${post.title} 2`} className="h-[139px] w-full rounded-[12px] object-cover" />
            <img src={allPhotos[2]} alt={`${post.title} 3`} className="h-[139px] w-full rounded-[12px] object-cover" />
          </div>
        </div>
      )}
      {allPhotos.length >= 4 && (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <img src={allPhotos[0]} alt={post.title} className="h-[300px] w-full rounded-[16px] object-cover md:col-span-7" />
          <div className="grid grid-cols-2 gap-2.5 md:col-span-5">
            <img src={allPhotos[1]} alt={`${post.title} 2`} className="col-span-2 h-[144px] w-full rounded-[12px] object-cover" />
            <img src={allPhotos[2]} alt={`${post.title} 3`} className="h-[144px] w-full rounded-[12px] object-cover" />
            <img src={allPhotos[3]} alt={`${post.title} 4`} className="h-[144px] w-full rounded-[12px] object-cover" />
          </div>
        </div>
      )}

      {/* ================================================================
          TWO-COLUMN PROSE + RIGHT SPONSOR / READER LIST RAIL (Stitch)
          ================================================================ */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Left Prose Column */}
        <article className="flex min-w-0 flex-col gap-6">
          <RichContentRenderer content={post.content} format={post.content_format} />

          {/* Tags */}
          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {post.tags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/?tag=${tag.slug}&tab=articles`}
                  className="spring-press rounded-full px-3 py-1 text-[12px] font-medium"
                  style={{
                    backgroundColor: "var(--surface-container)",
                    color: "var(--ink-secondary)",
                  }}
                >
                  #{tag.name}
                </Link>
              ))}
            </div>
          )}

          {/* Engagement + Report Bar */}
          <EngagementBar
            postId={post.id}
            postTitle={post.title}
            initialLikes={post.likes_count}
            initialLiked={post.liked_by_me}
            initialBookmarked={post.bookmarked_by_me}
            commentsCount={commentsCount}
            viewsCount={views}
          />

          {/* Threaded Replies / Comments */}
          <CommentSection postId={post.id} onCountChange={setCommentsCount} />
        </article>

        {/* Right Reader Column: Sponsor + Reader Mailing List */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          {hasSponsor && (
            <SponsorCard
              name={post.sponsor_name}
              description={post.sponsor_description}
              url={post.sponsor_url}
              imageUrl={post.sponsor_image_url}
              ctaLabel={post.sponsor_cta_label}
            />
          )}

          {!isAnon ? (
            <AuthorSubscribeCard
              username={post.author.username}
              displayName={post.author.display_name}
            />
          ) : (
            <NewsletterCard />
          )}

          {/* Author Bio Card */}
          <section
            className="flex flex-col gap-3 rounded-[16px] border p-4"
            style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
          >
            <span className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
              {isAnon ? "Pseudonymous Voice" : "About the Author"}
            </span>
            <AuthorWrapper className="flex items-center gap-3">
              {post.author.avatar_url && !isAnon ? (
                <img
                  src={post.author.avatar_url}
                  alt={post.author.display_name}
                  className="h-11 w-11 shrink-0 rounded-full object-cover"
                />
              ) : (
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                  style={{
                    backgroundColor: isAnon ? "var(--tertiary-soft)" : "var(--accent-soft)",
                    color: isAnon ? "var(--tertiary-ink)" : "var(--accent-ink)",
                  }}
                >
                  {isAnon ? <ShieldCheck className="h-5 w-5" /> : getInitials(post.author.display_name)}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate font-editorial text-[18px] font-bold" style={{ color: "var(--ink)" }}>
                  {post.author.display_name}
                </p>
                {!isAnon && (
                  <p className="truncate font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                    /u/{post.author.username}
                  </p>
                )}
              </div>
            </AuthorWrapper>
            <p className="text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              {post.author.bio || "Contributor on Bahumukh."}
            </p>
          </section>
        </aside>
      </div>

      {/* Continue Reading */}
      {post.related_posts.length > 0 && (
        <section className="mt-8 border-t pt-8" style={{ borderColor: "var(--border)" }}>
          <h2 className="font-editorial mb-5 text-[24px] font-bold" style={{ color: "var(--ink)" }}>
            Continue reading
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {post.related_posts.slice(0, 2).map((related) => (
              <PostCard key={related.id} post={related} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
