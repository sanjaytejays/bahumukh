import React from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, Heart, MessageCircle } from "lucide-react";
import type { PostSummary } from "@/lib/types";
import { formatCompactNumber, formatDate, getInitials } from "@/lib/utils";

interface PostCardProps {
  post: PostSummary;
  variant?: "featured" | "grid" | "compact";
  index?: number;
}

export function PostCard({ post, variant = "grid", index }: PostCardProps) {
  if (variant === "featured") {
    return (
      <article
        className="group grid overflow-hidden rounded-2xl border transition-all hover:border-[var(--border-strong)] lg:grid-cols-12"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <Link href={`/posts/${post.slug}`} className="relative block aspect-[16/10] overflow-hidden lg:col-span-7 lg:aspect-auto lg:min-h-[380px]">
          {post.cover_image_url ? (
            <img
              src={post.cover_image_url}
              alt={post.title}
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center font-editorial text-6xl opacity-20"
              style={{ backgroundColor: "var(--surface-muted)", color: "var(--ink)" }}
            >
              B
            </div>
          )}
        </Link>

        <div className="flex flex-col justify-between p-6 sm:p-9 lg:col-span-5">
          <div>
            <div className="flex items-center gap-2.5 text-xs font-medium">
              <span
                className="rounded-full px-2.5 py-0.5 font-semibold uppercase tracking-wider"
                style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
              >
                Featured
              </span>
              {post.category && (
                <Link
                  href={`/?category=${post.category.slug}`}
                  className="hover:underline"
                  style={{ color: post.category.accent_color }}
                >
                  {post.category.name}
                </Link>
              )}
            </div>

            <Link href={`/posts/${post.slug}`} className="mt-4 block">
              <h2
                className="font-editorial text-3xl font-medium leading-[1.15] tracking-tight transition-colors group-hover:text-[var(--accent)] sm:text-4xl"
                style={{ color: "var(--ink)" }}
              >
                {post.title}
              </h2>
            </Link>

            <p className="mt-4 line-clamp-3 text-base leading-relaxed" style={{ color: "var(--ink-muted)" }}>
              {post.excerpt}
            </p>
          </div>

          <div className="mt-8 flex items-center justify-between gap-4 border-t pt-5" style={{ borderColor: "var(--border)" }}>
            <Link href={`/profile/${post.author.username}`} className="flex items-center gap-2.5">
              {post.author.avatar_url ? (
                <img
                  src={post.author.avatar_url}
                  alt={post.author.display_name}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold"
                  style={{ backgroundColor: "var(--surface-muted)", color: "var(--ink)" }}
                >
                  {getInitials(post.author.display_name)}
                </div>
              )}
              <div>
                <p className="text-sm font-medium leading-tight" style={{ color: "var(--ink)" }}>
                  {post.author.display_name}
                </p>
                <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  {formatDate(post.published_at)} · {post.reading_time_minutes} min read
                </p>
              </div>
            </Link>

            <Link
              href={`/posts/${post.slug}`}
              className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors group-hover:border-[var(--accent)] group-hover:text-[var(--accent)]"
              style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}
              aria-label={`Read ${post.title}`}
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  if (variant === "compact") {
    return (
      <Link href={`/posts/${post.slug}`} className="group flex items-start gap-3.5 py-3">
        {index !== undefined && (
          <span
            className="font-editorial w-7 shrink-0 text-2xl font-medium leading-none opacity-45 transition-opacity group-hover:opacity-100"
            style={{ color: "var(--accent)" }}
          >
            {String(index + 1).padStart(2, "0")}
          </span>
        )}
        <div className="min-w-0">
          {post.category && (
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: post.category.accent_color }}>
              {post.category.name}
            </p>
          )}
          <h4
            className="font-editorial mt-0.5 line-clamp-2 text-base font-medium leading-snug transition-colors group-hover:text-[var(--accent)]"
            style={{ color: "var(--ink)" }}
          >
            {post.title}
          </h4>
          <p className="mt-1 text-xs" style={{ color: "var(--ink-muted)" }}>
            {post.author.display_name} · {post.reading_time_minutes} min
          </p>
        </div>
      </Link>
    );
  }

  return (
    <article
      className="group flex h-full flex-col overflow-hidden rounded-2xl border transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
      style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    >
      <Link href={`/posts/${post.slug}`} className="relative block aspect-[16/10] overflow-hidden">
        {post.cover_image_url ? (
          <img
            src={post.cover_image_url}
            alt={post.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center font-editorial text-5xl opacity-15"
            style={{ backgroundColor: "var(--surface-muted)", color: "var(--ink)" }}
          >
            B
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs">
          {post.category ? (
            <Link
              href={`/?category=${post.category.slug}`}
              className="font-semibold uppercase tracking-wider hover:underline"
              style={{ color: post.category.accent_color }}
            >
              {post.category.name}
            </Link>
          ) : (
            <span style={{ color: "var(--ink-muted)" }}>Story</span>
          )}
          <span className="inline-flex items-center gap-1" style={{ color: "var(--ink-muted)" }}>
            <Clock className="h-3 w-3" /> {post.reading_time_minutes} min
          </span>
        </div>

        <Link href={`/posts/${post.slug}`} className="mt-2.5 block">
          <h3
            className="font-editorial line-clamp-2 text-xl font-medium leading-snug tracking-tight transition-colors group-hover:text-[var(--accent)]"
            style={{ color: "var(--ink)" }}
          >
            {post.title}
          </h3>
        </Link>

        <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed" style={{ color: "var(--ink-muted)" }}>
          {post.excerpt}
        </p>

        <div
          className="mt-5 flex items-center justify-between gap-2 border-t pt-3.5 text-xs"
          style={{ borderColor: "var(--border)" }}
        >
          <Link href={`/profile/${post.author.username}`} className="flex min-w-0 items-center gap-2">
            {post.author.avatar_url ? (
              <img
                src={post.author.avatar_url}
                alt={post.author.display_name}
                className="h-6 w-6 rounded-full object-cover"
              />
            ) : (
              <div
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
                style={{ backgroundColor: "var(--surface-muted)", color: "var(--ink)" }}
              >
                {getInitials(post.author.display_name)}
              </div>
            )}
            <span className="truncate font-medium" style={{ color: "var(--ink-secondary)" }}>
              {post.author.display_name}
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-3" style={{ color: "var(--ink-muted)" }}>
            <span className="inline-flex items-center gap-1">
              <Heart className="h-3.5 w-3.5" /> {formatCompactNumber(post.likes_count)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="h-3.5 w-3.5" /> {post.comments_count}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
