"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { PostDetail, PostInput } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { MarkdownEditor } from "@/components/MarkdownEditor";

export default function EditPostPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { accessToken, loading: authLoading } = useAuth();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!accessToken || !params?.id) {
      setError("Sign in as the post author to edit this story.");
      setLoading(false);
      return;
    }

    api
      .getPostForEdit(params.id, accessToken)
      .then((data) => setPost(data))
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Unable to load post.");
      })
      .finally(() => setLoading(false));
  }, [accessToken, authLoading, params?.id]);

  const handleSave = async (payload: PostInput) => {
    if (!accessToken || !post) return;
    setSaving(true);
    try {
      const updated = await api.updatePost(post.id, payload, accessToken);
      if (updated.status === "published") {
        router.push(`/posts/${updated.slug}`);
      } else {
        router.push("/dashboard");
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <div className="h-96 animate-pulse rounded-2xl" style={{ backgroundColor: "var(--surface-muted)" }} />
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-editorial text-3xl font-medium" style={{ color: "var(--ink)" }}>
          Cannot open editor
        </h1>
        <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
          {error || "Post not found."}
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-block rounded-full px-5 py-2.5 text-sm font-medium text-white"
          style={{ backgroundColor: "var(--accent)" }}
        >
          Back to studio
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs font-medium hover:text-[var(--ink)]"
        style={{ color: "var(--ink-muted)" }}
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to studio
      </Link>
      <h1 className="font-editorial mb-8 mt-3 text-4xl font-medium" style={{ color: "var(--ink)" }}>
        Edit story
      </h1>
      <MarkdownEditor initialPost={post} onSave={handleSave} saving={saving} />
    </div>
  );
}
