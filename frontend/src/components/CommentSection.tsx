"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, MessageSquare, Reply, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { CommentItem } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { formatRelativeDate, getInitials } from "@/lib/utils";

interface CommentSectionProps {
  postId: string;
  onCountChange?: (count: number) => void;
}

function countAll(list: CommentItem[]): number {
  return list.reduce((acc, item) => acc + 1 + countAll(item.replies), 0);
}

export function CommentSection({ postId, onCountChange }: CommentSectionProps) {
  const { user, accessToken } = useAuth();
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchComments = async () => {
    try {
      const list = await api.listComments(postId);
      setComments(list);
      onCountChange?.(countAll(list));
    } catch {
      // Ignore transient error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchComments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !draft.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.createComment(
        postId,
        { content: draft.trim(), parent_id: replyTo?.id ?? null },
        accessToken
      );
      setDraft("");
      setReplyTo(null);
      await fetchComments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to post comment.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    if (!accessToken) return;
    try {
      await api.deleteComment(commentId, accessToken);
      await fetchComments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete comment.");
    }
  };

  const renderComment = (item: CommentItem, depth = 0) => (
    <div key={item.id} className={depth > 0 ? "mt-4 border-l-2 pl-4" : "py-5"} style={{ borderColor: "var(--border)" }}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {item.author.avatar_url ? (
            <img
              src={item.author.avatar_url}
              alt={item.author.display_name}
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold"
              style={{ backgroundColor: "var(--surface-muted)", color: "var(--ink)" }}
            >
              {getInitials(item.author.display_name)}
            </div>
          )}
          <div>
            <Link
              href={`/profile/${item.author.username}`}
              className="text-sm font-semibold hover:underline"
              style={{ color: "var(--ink)" }}
            >
              {item.author.display_name}
            </Link>
            <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
              {formatRelativeDate(item.created_at)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {user && depth === 0 && (
            <button
              type="button"
              onClick={() => setReplyTo({ id: item.id, name: item.author.display_name })}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition-colors hover:bg-[var(--surface-muted)]"
              style={{ color: "var(--ink-muted)" }}
            >
              <Reply className="h-3.5 w-3.5" /> Reply
            </button>
          )}
          {user && user.id === item.author.id && (
            <button
              type="button"
              onClick={() => handleDelete(item.id)}
              className="rounded-lg p-1.5 text-red-600 transition-colors hover:bg-red-500/10"
              aria-label="Delete comment"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
        {item.content}
      </p>

      {item.replies.length > 0 && (
        <div className="mt-2 space-y-2">{item.replies.map((r) => renderComment(r, depth + 1))}</div>
      )}
    </div>
  );

  return (
    <section id="comments" className="mt-14 border-t pt-10" style={{ borderColor: "var(--border)" }}>
      <div className="flex items-center gap-2">
        <MessageSquare className="h-5 w-5" style={{ color: "var(--accent)" }} />
        <h2 className="font-editorial text-2xl font-medium" style={{ color: "var(--ink)" }}>
          Responses ({countAll(comments)})
        </h2>
      </div>

      {user ? (
        <form onSubmit={handleSubmit} className="mt-5">
          {replyTo && (
            <div
              className="mb-2 flex items-center justify-between rounded-lg px-3 py-1.5 text-xs"
              style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
            >
              <span>Replying to {replyTo.name}</span>
              <button type="button" onClick={() => setReplyTo(null)} className="font-semibold underline">
                Cancel
              </button>
            </div>
          )}
          <textarea
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Share a thoughtful perspective..."
            className="w-full rounded-xl border p-3.5 text-sm outline-none transition-colors focus:border-[var(--accent)]"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--ink)",
            }}
          />
          {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
          <div className="mt-3 flex justify-end">
            <button
              type="submit"
              disabled={submitting || !draft.trim()}
              className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)" }}
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Post response
            </button>
          </div>
        </form>
      ) : (
        <div
          className="mt-5 flex flex-col items-start justify-between gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center"
          style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
        >
          <p className="text-sm" style={{ color: "var(--ink-secondary)" }}>
            Join the conversation — sign in to share your thoughts on this story.
          </p>
          <Link
            href="/login"
            className="rounded-full px-4 py-2 text-sm font-medium text-white"
            style={{ backgroundColor: "var(--accent)" }}
          >
            Sign in
          </Link>
        </div>
      )}

      <div className="mt-6 divide-y" style={{ borderColor: "var(--border)" }}>
        {loading ? (
          <p className="py-8 text-center text-sm" style={{ color: "var(--ink-muted)" }}>
            Loading responses...
          </p>
        ) : comments.length === 0 ? (
          <p className="py-8 text-center text-sm" style={{ color: "var(--ink-muted)" }}>
            No responses yet. Start the conversation.
          </p>
        ) : (
          comments.map((c) => renderComment(c))
        )}
      </div>
    </section>
  );
}
