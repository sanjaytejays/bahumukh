import React from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, Headphones, Heart, MessageCircle, ShieldCheck } from "lucide-react";
import type { PostSummary } from "@/lib/types";
import { getLanguageLabel } from "@/lib/languages";
import { formatCompactNumber, formatDate, getInitials } from "@/lib/utils";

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

  if (variant === "featured") {
    return (
      <article
        className="folio-frame group grid overflow-hidden rounded-[10px] transition-all lg:grid-cols-12"
        style={{ backgroundColor: "var(--surface)" }}
      >
        <Link href={postHref} className="relative block aspect-[16/10] overflow-hidden lg:col-span-7 lg:aspect-auto lg:min-h-[380px]">
          {post.cover_image_url ? (
            <img
              src={post.cover_image_url}
              alt={post.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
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
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider"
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
              {post.language !== "en" && (
                <span className="rounded-full border px-2 py-0.5 text-[11px]" style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}>
                  {getLanguageLabel(post.language)}
                </span>
              )}
              {post.audio_url && (
                <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: "var(--teal-soft)", color: "var(--teal-ink)" }}>
                  <Headphones className="h-3 w-3" /> Audio
                </span>
              )}
            </div>

            <Link href={postHref} className="mt-4 block">
              <h2
                className="font-editorial text-3xl font-bold leading-[1.15] tracking-tight transition-colors group-hover:text-[var(--accent)] sm:text-4xl"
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
            <AuthorLink className="flex items-center gap-2.5">
              {post.author.avatar_url && !isAnon ? (
                <img
                  src={post.author.avatar_url}
                  alt={post.author.display_name}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold"
                  style={{ backgroundColor: isAnon ? "var(--teal-soft)" : "var(--surface-muted)", color: isAnon ? "var(--teal-ink)" : "var(--ink)" }}
                >
                  {isAnon ? <ShieldCheck className="h-4 w-4" /> : getInitials(post.author.display_name)}
                </div>
              )}
              <div>
                <p className="flex items-center gap-1.5 text-sm font-medium leading-tight" style={{ color: "var(--ink)" }}>
                  {post.author.display_name}
                  {post.verified_role_badge && (
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ backgroundColor: "var(--teal-soft)", color: "var(--teal-ink)" }}>
                      {post.verified_role_badge}
                    </span>
                  )}
                </p>
                <p className="tabular-nums text-xs" style={{ color: "var(--ink-muted)" }}>
                  {formatDate(post.published_at)} · {post.reading_time_minutes} min read
                </p>
              </div>
            </AuthorLink>

            <Link
              href={postHref}
              className="flex h-9 w-9 items-center justify-center rounded-[6px] border transition-colors group-hover:border-[var(--accent)] group-hover:text-[var(--accent)]"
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
      <Link href={postHref} className="group flex items-start gap-3.5 py-3">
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
      className="group flex h-full flex-col overflow-hidden rounded-[10px] border transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
      style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    >
      <Link href={postHref} className="relative block aspect-[16/10] overflow-hidden">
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
        {post.audio_url && (
          <span
            className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm"
          >
            <Headphones className="h-3 w-3" /> Voice note
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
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
            {post.language !== "en" && (
              <span className="rounded px-1.5 py-0.5 text-[10px] font-medium" style={{ backgroundColor: "var(--surface-muted)", color: "var(--ink-muted)" }}>
                {getLanguageLabel(post.language)}
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1" style={{ color: "var(--ink-muted)" }}>
            <Clock className="h-3 w-3" /> {post.reading_time_minutes} min
          </span>
        </div>

        <Link href={postHref} className="mt-2.5 block">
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
          <AuthorLink className="flex min-w-0 items-center gap-2">
            {post.author.avatar_url && !isAnon ? (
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
                {isAnon ? <ShieldCheck className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} /> : getInitials(post.author.display_name)}
              </div>
            )}
            <span className="truncate font-medium" style={{ color: "var(--ink-secondary)" }}>
              {post.author.display_name}
            </span>
          </AuthorLink>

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
