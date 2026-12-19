import React from "react";
import Link from "next/link";
import { ArrowRight, Heart, MessageCircle, Play, ShieldCheck } from "lucide-react";
import type { PostSummary } from "@/lib/types";
import { getLanguageLabel } from "@/lib/languages";
import { formatCompactNumber, getInitials } from "@/lib/utils";

interface PostCardProps {
  post: PostSummary;
  variant?: "featured" | "grid" | "compact";
  index?: number;
}

export function PostCard({ post, variant = "grid", index }: PostCardProps) {
  const postHref = `/post/${post.slug}`;
  const isAnon = post.is_anonymous || post.author.is_anonymous;
  const authorHref = isAnon ? "#" : `/u/${post.author.username}`;

  const AuthorLink = ({ className, children }: { className?: string; children: React.ReactNode }) =>
    isAnon ? (
      <span className={className}>{children}</span>
    ) : (
      <Link href={authorHref} className={className}>
        {children}
      </Link>
    );

  if (variant === "compact") {
    return (
      <Link href={postHref} className="group flex items-start gap-3 py-3">
        {index !== undefined && (
          <span
            className="font-editorial w-6 shrink-0 text-xl font-bold leading-none opacity-50 group-hover:opacity-100"
            style={{ color: "var(--accent)" }}
          >
            {String(index + 1).padStart(2, "0")}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-[11px] font-medium" style={{ color: "var(--accent)" }}>
            {post.category?.name || "Essay"} · {getLanguageLabel(post.language)}
          </p>
          <h4
            className="font-editorial mt-0.5 line-clamp-2 text-[16px] font-semibold leading-snug group-hover:underline"
            style={{ color: "var(--ink)" }}
          >
            {post.title}
          </h4>
          <p className="mt-1 font-mono text-[11px] tabular-nums" style={{ color: "var(--ink-muted)" }}>
            {post.reading_time_minutes} min read
          </p>
        </div>
      </Link>
    );
  }

  // Exact Stitch Editorial Article Preview Card (WebSocialHomeFeed Card 2)
  return (
    <article
      className="animate-card-enter hover-lift group flex flex-col gap-4 rounded-[16px] border p-5 sm:p-6"
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--border)",
      }}
    >
      {/* Author Header + Category / Language Pills */}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <AuthorLink className="flex items-center gap-2.5">
          {post.author.avatar_url && !isAnon ? (
            <img
              src={post.author.avatar_url}
              alt={post.author.display_name}
              className="h-10 w-10 rounded-full object-cover shrink-0"
            />
          ) : (
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold"
              style={{
                backgroundColor: isAnon ? "var(--tertiary-soft)" : "var(--accent-soft)",
                color: isAnon ? "var(--tertiary-ink)" : "var(--accent-ink)",
              }}
            >
              {isAnon ? <ShieldCheck className="h-4 w-4" /> : getInitials(post.author.display_name)}
            </div>
          )}
          <div className="flex flex-col leading-tight">
            <span className="flex items-center gap-1.5 text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
              {post.author.display_name}
              {isAnon && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{ backgroundColor: "var(--tertiary-soft)", color: "var(--tertiary-ink)" }}
                >
                  Pseudonymous
                </span>
              )}
            </span>
            <span className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
              {isAnon ? "Protected author" : `/u/${post.author.username}`} · {post.reading_time_minutes} min read
            </span>
          </div>
        </AuthorLink>

        <div className="flex flex-wrap items-center gap-1.5">
          {post.category && (
            <Link
              href={`/?category=${post.category.slug}`}
              className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent-ink)",
              }}
            >
              {post.category.name}
            </Link>
          )}
          <span
            className="rounded-full px-2.5 py-1 text-[11px] font-medium"
            style={{
              backgroundColor: "var(--surface-container)",
              color: "var(--ink-secondary)",
            }}
          >
            {getLanguageLabel(post.language)}
          </span>
        </div>
      </header>

      {/* Cover Image (clean Stitch frame if uploaded) */}
      {post.cover_image_url && (
        <Link href={postHref} className="block overflow-hidden rounded-[12px]">
          <img
            src={post.cover_image_url}
            alt={post.title}
            className="max-h-64 w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
        </Link>
      )}

      {/* Serif Headline + Excerpt */}
      <Link href={postHref} className="flex flex-col gap-1.5">
        <h3
          className="font-editorial text-[24px] font-semibold leading-[1.28] tracking-[-0.015em] transition-colors group-hover:text-[var(--accent)]"
          style={{ color: "var(--ink)" }}
        >
          {post.title}
        </h3>
        {post.excerpt && (
          <p className="line-clamp-2 text-[15px] leading-[1.52]" style={{ color: "var(--ink-secondary)" }}>
            {post.excerpt}
          </p>
        )}
      </Link>

      {/* Signature Stitch Abyssal Teal Audio Companion Pill */}
      {post.audio_url && (
        <Link
          href={postHref}
          className="flex items-center justify-between gap-4 rounded-[12px] px-4 py-2.5 transition-opacity hover:opacity-95"
          style={{
            backgroundColor: "var(--accent-container)",
            color: "#8FD3D0",
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: "#8FD3D0", color: "#003736" }}
            >
              <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
            </span>
            <div className="flex flex-col leading-tight">
              <span className="text-[12px] font-semibold text-white">
                Audio Companion · Author&apos;s Voice Note
              </span>
              <span className="font-mono text-[11px] tabular-nums opacity-90">
                {post.audio_duration_seconds
                  ? `${Math.floor(post.audio_duration_seconds / 60)}:${String(post.audio_duration_seconds % 60).padStart(2, "0")}`
                  : "2:00"}{" "}
                · Listen inside
              </span>
            </div>
          </div>

          <div className="hidden h-5 items-center gap-1 sm:flex" aria-hidden="true">
            {[10, 18, 8, 15, 20, 11].map((h, i) => (
              <span
                key={i}
                className="wave-bar wave-bar-playing w-1 rounded-full bg-current"
                style={{ height: `${h}px`, animationDelay: `${i * 110}ms` }}
              />
            ))}
          </div>
        </Link>
      )}

      {/* Footer Engagement + Read Essay CTA */}
      <footer
        className="flex items-center justify-between border-t pt-3.5"
        style={{ borderColor: "var(--border)" }}
      >
        <div
          className="flex items-center gap-4 font-mono text-[12px] tabular-nums"
          style={{ color: "var(--ink-muted)" }}
        >
          <span className="inline-flex items-center gap-1">
            <Heart className="h-3.5 w-3.5" /> {formatCompactNumber(post.likes_count)} likes
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageCircle className="h-3.5 w-3.5" /> {post.comments_count} replies
          </span>
        </div>

        <Link
          href={postHref}
          className="inline-flex items-center gap-1 text-[14px] font-semibold hover:underline"
          style={{ color: "var(--accent)" }}
        >
          <span>Read Essay</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </article>
  );
}
