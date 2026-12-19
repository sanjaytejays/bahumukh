"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, MessageCircle, Repeat2, Share2, ShieldCheck, Trash2 } from "lucide-react";
import { social } from "@/lib/social";
import type { ThoughtItem } from "@/lib/types";
import { getLanguageLabel } from "@/lib/languages";
import { useAuth } from "./AuthProvider";
import { ThoughtComposer } from "./ThoughtComposer";
import { formatRelativeDate, getInitials } from "@/lib/utils";

interface ThoughtCardProps {
  thought: ThoughtItem;
  onRefresh?: () => void;
}

export function ThoughtCard({ thought, onRefresh }: ThoughtCardProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [liked, setLiked] = useState(thought.liked_by_me);
  const [likes, setLikes] = useState(thought.likes_count);
  const [reposts, setReposts] = useState(thought.reposts_count);
  const [showReplies, setShowReplies] = useState(false);
  const [replies, setReplies] = useState<ThoughtItem[]>([]);
  const [repliesCount, setRepliesCount] = useState(thought.replies_count);

  const isAnon = thought.is_anonymous || thought.author.is_anonymous;
  const shown = thought.reposted_thought || thought;

  const handleLike = async () => {
    if (!user) {
      router.push("/login");
      return;
    }
    const res = await social.toggleThoughtLike(thought.id);
    setLiked(res.active);
    setLikes(res.count);
  };

  const handleRepost = async () => {
    if (!user) {
      router.push("/login");
      return;
    }
    const targetId = thought.repost_of_id || thought.id;
    await social.createThought({
      content: shown.content,
      language: thought.language,
      repost_of_id: targetId,
    });
    setReposts((c) => c + 1);
    onRefresh?.();
  };

  const toggleReplies = async () => {
    const next = !showReplies;
    setShowReplies(next);
    if (next) {
      const list = await social.listThoughts({ parentId: thought.id });
      setReplies(list);
      setRepliesCount(list.length);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this thought?")) return;
    await social.deleteThought(thought.id);
    onRefresh?.();
  };

  const AuthorTag = ({ children }: { children: React.ReactNode }) =>
    isAnon ? (
      <span className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
        {children}
      </span>
    ) : (
      <Link
        href={`/u/${shown.author.username}`}
        className="text-[15px] font-semibold hover:underline"
        style={{ color: "var(--ink)" }}
      >
        {children}
      </Link>
    );

  return (
    <article
      className="animate-card-enter hover-lift flex flex-col gap-3.5 rounded-[16px] border p-5 sm:p-6"
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--border)",
      }}
    >
      {thought.reposted_thought && (
        <p className="flex items-center gap-1.5 font-mono text-[11px] font-medium" style={{ color: "var(--accent)" }}>
          <Repeat2 className="h-3.5 w-3.5" /> {thought.author.display_name} reposted
        </p>
      )}

      {/* Stitch Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold"
            style={{
              backgroundColor: isAnon ? "var(--tertiary-soft)" : "var(--accent-soft)",
              color: isAnon ? "var(--tertiary-ink)" : "var(--accent-ink)",
            }}
          >
            {isAnon ? (
              <ShieldCheck className="h-4 w-4" />
            ) : shown.author.avatar_url ? (
              <img src={shown.author.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              getInitials(shown.author.display_name)
            )}
          </div>

          <div className="flex min-w-0 flex-col leading-tight">
            <div className="flex flex-wrap items-center gap-1.5">
              <AuthorTag>{shown.author.display_name}</AuthorTag>
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: isAnon ? "var(--tertiary-soft)" : "var(--accent-soft)",
                  color: isAnon ? "var(--tertiary-ink)" : "var(--accent-ink)",
                }}
              >
                {isAnon ? "Pseudonymous" : "Thought"}
              </span>
            </div>
            <span className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
              {isAnon ? "Protected identity" : `/u/${shown.author.username}`} · {formatRelativeDate(thought.created_at)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className="rounded-full px-2.5 py-1 text-[11px] font-medium"
            style={{
              backgroundColor: "var(--surface-container)",
              color: "var(--ink-secondary)",
            }}
          >
            {getLanguageLabel(thought.language)}
          </span>
          {user?.id === thought.author.id && (
            <button
              type="button"
              onClick={handleDelete}
              className="rounded-full p-1.5 text-red-600 opacity-70 hover:bg-red-500/10 hover:opacity-100"
              aria-label="Delete thought"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Body */}
      <p
        className="whitespace-pre-wrap text-[15px] leading-[1.52]"
        style={{ color: "var(--ink)" }}
      >
        {shown.content}
      </p>

      {/* Media */}
      {thought.image_url && (
        <img
          src={thought.image_url}
          alt=""
          className="max-h-80 w-full rounded-[12px] border object-cover"
          style={{ borderColor: "var(--border)" }}
        />
      )}

      {/* Footer Engagement */}
      <footer
        className="flex items-center justify-between border-t pt-3"
        style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}
      >
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={handleLike}
            className="spring-press inline-flex items-center gap-1.5 font-mono text-[12px] tabular-nums transition-colors hover:text-[var(--accent)]"
            style={{ color: liked ? "var(--accent)" : undefined }}
          >
            <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
            <span>{likes}</span>
          </button>

          <button
            type="button"
            onClick={toggleReplies}
            className="spring-press inline-flex items-center gap-1.5 font-mono text-[12px] tabular-nums transition-colors hover:text-[var(--accent)]"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{repliesCount}</span>
          </button>

          <button
            type="button"
            onClick={handleRepost}
            className="spring-press inline-flex items-center gap-1.5 font-mono text-[12px] tabular-nums transition-colors hover:text-[var(--accent)]"
          >
            <Repeat2 className="h-4 w-4" />
            <span>{reposts}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/?tab=thoughts`)}
          className="spring-press hover:text-[var(--accent)]"
          aria-label="Share thought"
        >
          <Share2 className="h-4 w-4" />
        </button>
      </footer>

      {/* Threaded Replies */}
      {showReplies && (
        <div
          className="flex flex-col gap-3 border-l-2 pl-4 pt-1"
          style={{ borderColor: "var(--border)" }}
        >
          <ThoughtComposer
            compact
            parentId={thought.id}
            placeholder="Write a reply..."
            onPosted={async () => {
              const list = await social.listThoughts({ parentId: thought.id });
              setReplies(list);
              setRepliesCount(list.length);
            }}
          />
          {replies.map((reply) => (
            <div
              key={reply.id}
              className="rounded-[12px] p-3"
              style={{ backgroundColor: "var(--surface-muted)" }}
            >
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold" style={{ color: "var(--ink)" }}>
                  {reply.author.display_name}
                </span>
                <span style={{ color: "var(--ink-muted)" }}>
                  · {formatRelativeDate(reply.created_at)}
                </span>
              </div>
              <p
                className="mt-1 whitespace-pre-wrap text-sm"
                style={{ color: "var(--ink-secondary)" }}
              >
                {reply.content}
              </p>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
