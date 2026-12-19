"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Check, Eye, Heart, MessageCircle, Share2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "./AuthProvider";
import { ReportPostModal } from "./ReportPostModal";
import { formatCompactNumber } from "@/lib/utils";

interface EngagementBarProps {
  postId: string;
  postTitle?: string;
  initialLikes: number;
  initialLiked: boolean;
  initialBookmarked: boolean;
  commentsCount: number;
  viewsCount: number;
}

export function EngagementBar({
  postId,
  postTitle = "Story",
  initialLikes,
  initialLiked,
  initialBookmarked,
  commentsCount,
  viewsCount,
}: EngagementBarProps) {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [likes, setLikes] = useState(initialLikes);
  const [liked, setLiked] = useState(initialLiked);
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const requireAuth = () => {
    setNotice("Sign in to like and bookmark stories.");
    setTimeout(() => setNotice(null), 3500);
    router.push("/login");
  };

  const handleLike = async () => {
    if (!accessToken) {
      requireAuth();
      return;
    }
    try {
      const res = await api.toggleLike(postId, accessToken);
      setLiked(res.active);
      setLikes(res.count);
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : "Could not update like.");
      setTimeout(() => setNotice(null), 3500);
    }
  };

  const handleBookmark = async () => {
    if (!accessToken) {
      requireAuth();
      return;
    }
    try {
      const res = await api.toggleBookmark(postId, accessToken);
      setBookmarked(res.active);
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : "Could not update bookmark.");
      setTimeout(() => setNotice(null), 3500);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-2">
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-y py-3"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleLike}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors hover:border-[var(--accent)]"
            style={{
              borderColor: liked ? "var(--accent)" : "var(--border)",
              backgroundColor: liked ? "var(--accent-soft)" : "transparent",
              color: liked ? "var(--accent-ink)" : "var(--ink-secondary)",
            }}
          >
            <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
            <span>{formatCompactNumber(likes)}</span>
          </button>

          <a
            href="#comments"
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-sm transition-colors hover:text-[var(--ink)]"
            style={{ color: "var(--ink-muted)" }}
          >
            <MessageCircle className="h-4 w-4" />
            <span>{commentsCount}</span>
          </a>

          <span className="inline-flex items-center gap-1.5 text-sm" style={{ color: "var(--ink-muted)" }}>
            <Eye className="h-4 w-4" />
            <span>{formatCompactNumber(viewsCount)}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBookmark}
            aria-label={bookmarked ? "Remove bookmark" : "Bookmark story"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:border-[var(--accent)]"
            style={{
              borderColor: bookmarked ? "var(--accent)" : "var(--border)",
              backgroundColor: bookmarked ? "var(--accent-soft)" : "transparent",
              color: bookmarked ? "var(--accent-ink)" : "var(--ink-secondary)",
            }}
          >
            <Bookmark className={`h-4 w-4 ${bookmarked ? "fill-current" : ""}`} />
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label="Copy link"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors hover:border-[var(--border-strong)]"
            style={{
              borderColor: "var(--border)",
              color: "var(--ink-secondary)",
            }}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" /> Share
              </>
            )}
          </button>

          <ReportPostModal postId={postId} postTitle={postTitle} />
        </div>
      </div>

      {notice && (
        <p className="text-xs" style={{ color: "var(--accent)" }}>
          {notice}
        </p>
      )}
    </div>
  );
}
