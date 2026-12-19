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
      content: thought.reposted_thought?.content || thought.content,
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
    isAnon ? <span className="font-semibold" style={{ color: "var(--ink)" }}>{children}</span> : (
      <Link href={`/u/${thought.author.username}`} className="font-semibold hover:underline" style={{ color: "var(--ink)" }}>
        {children}
      </Link>
    );

  return (
    <article
      className="rounded-[10px] border p-5 transition-colors hover:border-[var(--border-strong)]"
      style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    >
      {thought.reposted_thought && (
        <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium" style={{ color: "var(--teal)" }}>
          <Repeat2 className="h-3.5 w-3.5" /> {thought.author.display_name} reposted
        </p>
      )}

      <div className="flex items-start gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold"
          style={{
            backgroundColor: isAnon ? "var(--teal-soft)" : "var(--surface-muted)",
            color: isAnon ? "var(--teal-ink)" : "var(--ink)",
          }}
        >
          {isAnon ? (
            <ShieldCheck className="h-4 w-4" />
          ) : thought.author.avatar_url ? (
            <img src={thought.author.avatar_url} alt="" className="h-full w-full object-cover" />
          ) : (
            getInitials(thought.author.display_name)
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-sm">
              <AuthorTag>
                {thought.reposted_thought ? thought.reposted_thought.author.display_name : thought.author.display_name}
              </AuthorTag>
              {!isAnon && (
                <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  @{thought.reposted_thought ? thought.reposted_thought.author.username : thought.author.username}
                </span>
              )}
              {isAnon && (
                <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ backgroundColor: "var(--teal-soft)", color: "var(--teal-ink)" }}>
                  Pseudonymous
                </span>
              )}
              {thought.language !== "en" && (
                <span className="rounded px-1.5 py-0.5 text-[10px]" style={{ backgroundColor: "var(--surface-muted)", color: "var(--ink-muted)" }}>
                  {getLanguageLabel(thought.language)}
                </span>
              )}
              <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                · {formatRelativeDate(thought.created_at)}
              </span>
            </div>

            {user?.id === thought.author.id && (
              <button
                type="button"
                onClick={handleDelete}
                className="rounded p-1 text-red-600 opacity-70 hover:bg-red-500/10 hover:opacity-100"
                aria-label="Delete thought"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            {thought.reposted_thought ? thought.reposted_thought.content : thought.content}
          </p>

          {thought.image_url && (
            <img
              src={thought.image_url}
              alt=""
              className="mt-3 max-h-80 w-full rounded-[8px] border object-cover"
              style={{ borderColor: "var(--border)" }}
            />
          )}

          {/* Action bar */}
          <div className="mt-3.5 flex items-center gap-6 text-xs" style={{ color: "var(--ink-muted)" }}>
            <button
              type="button"
              onClick={handleLike}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--accent)]"
              style={{ color: liked ? "var(--accent)" : undefined }}
            >
              <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
              <span className="tabular-nums">{likes}</span>
            </button>

            <button
              type="button"
              onClick={toggleReplies}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--teal)]"
            >
              <MessageCircle className="h-4 w-4" />
              <span className="tabular-nums">{repliesCount}</span>
            </button>

            <button
              type="button"
              onClick={handleRepost}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--teal)]"
            >
              <Repeat2 className="h-4 w-4" />
              <span className="tabular-nums">{reposts}</span>
            </button>

            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/?tab=thoughts`)}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--ink)]"
              aria-label="Share thought"
            >
              <Share2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Replies Thread */}
          {showReplies && (
            <div className="mt-4 space-y-3 border-l-2 pl-4" style={{ borderColor: "var(--border)" }}>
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
                <div key={reply.id} className="rounded-[8px] border p-3" style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)" }}>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold" style={{ color: "var(--ink)" }}>{reply.author.display_name}</span>
                    <span style={{ color: "var(--ink-muted)" }}>· {formatRelativeDate(reply.created_at)}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm" style={{ color: "var(--ink-secondary)" }}>
                    {reply.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
