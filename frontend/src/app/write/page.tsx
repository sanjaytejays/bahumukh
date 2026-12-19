"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { api } from "@/lib/api";
import type { PostInput } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { MarkdownEditor } from "@/components/MarkdownEditor";

export default function WritePage() {
  const router = useRouter();
  const { user, accessToken, loading, supabaseReady } = useAuth();
  const [saving, setSaving] = useState(false);

  const handleSave = async (payload: PostInput) => {
    if (!accessToken) throw new Error("Please sign in first.");
    setSaving(true);
    try {
      const created = await api.createPost(payload, accessToken);
      if (created.status === "published") {
        router.push(`/posts/${created.slug}`);
      } else {
        router.push("/dashboard");
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <div className="h-96 animate-pulse rounded-2xl" style={{ backgroundColor: "var(--surface-muted)" }} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: "var(--accent)" }}>
          Author Studio
        </p>
        <h1 className="font-editorial mt-1.5 text-4xl font-medium" style={{ color: "var(--ink)" }}>
          Write a new story
        </h1>
      </div>

      {!user && (
        <div
          className="mb-6 flex flex-col items-start justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center"
          style={{ backgroundColor: "var(--accent-soft)", borderColor: "var(--border)", color: "var(--accent-ink)" }}
        >
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="text-sm">
              <p className="font-semibold">
                {supabaseReady
                  ? "Sign in to save drafts and publish"
                  : "Supabase connection needed to publish"}
              </p>
              <p className="mt-0.5 opacity-85">
                {supabaseReady
                  ? "You can draft here, then sign in with Supabase Auth to persist your story."
                  : "You can test the Markdown studio below. Add your Supabase keys in .env files to save & publish."}
              </p>
            </div>
          </div>
          <Link
            href="/login"
            className="shrink-0 rounded-full px-4 py-2 text-xs font-semibold text-white"
            style={{ backgroundColor: "var(--accent)" }}
          >
            Sign in
          </Link>
        </div>
      )}

      <MarkdownEditor onSave={handleSave} saving={saving} />
    </div>
  );
}
