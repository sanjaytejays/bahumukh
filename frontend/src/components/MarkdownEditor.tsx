"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bold,
  Code,
  Columns2,
  Eye,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  Loader2,
  PenLine,
  Quote,
  Upload,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Category, PostDetail, PostInput, PostStatus } from "@/lib/types";
import { estimateReadingTime } from "@/lib/utils";
import { useAuth } from "./AuthProvider";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface MarkdownEditorProps {
  initialPost?: PostDetail;
  onSave: (payload: PostInput) => Promise<void>;
  saving: boolean;
}

export function MarkdownEditor({ initialPost, onSave, saving }: MarkdownEditorProps) {
  const { accessToken } = useAuth();
  const [title, setTitle] = useState(initialPost?.title ?? "");
  const [excerpt, setExcerpt] = useState(initialPost?.excerpt ?? "");
  const [content, setContent] = useState(initialPost?.content ?? "");
  const [coverUrl, setCoverUrl] = useState(initialPost?.cover_image_url ?? "");
  const [categorySlug, setCategorySlug] = useState(initialPost?.category?.slug ?? "");
  const [tagsInput, setTagsInput] = useState(
    initialPost?.tags.map((t) => t.name).join(", ") ?? ""
  );
  const [isFeatured, setIsFeatured] = useState(initialPost?.is_featured ?? false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [mode, setMode] = useState<"split" | "write" | "preview">("split");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api
      .listCategories()
      .then((cats) => {
        setCategories(cats);
        if (!categorySlug && cats.length > 0 && !initialPost) {
          setCategorySlug(cats[0].slug);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const insertSnippet = (before: string, after = "", placeholder = "text") => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = `${content.slice(0, start)}${before}${selected}${after}${content.slice(end)}`;
    setContent(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 10);
  };

  const handleCoverUpload = async (file: File) => {
    if (!accessToken) {
      setError("Sign in with Supabase configured to upload images.");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const res = await api.uploadImage(file, accessToken);
      setCoverUrl(res.url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const submitWithStatus = async (status: PostStatus) => {
    setError(null);
    if (title.trim().length < 3) {
      setError("Title must be at least 3 characters long.");
      return;
    }
    if (content.trim().length < 10) {
      setError("Write at least a sentence before saving.");
      return;
    }
    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 6);

    try {
      await onSave({
        title: title.trim(),
        excerpt: excerpt.trim() || undefined,
        content,
        cover_image_url: coverUrl.trim() || null,
        category_slug: categorySlug || null,
        tags,
        status,
        is_featured: isFeatured,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save story.");
    }
  };

  const readMins = estimateReadingTime(content);

  return (
    <div className="space-y-6">
      {/* Action toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-1 rounded-xl p-1" style={{ backgroundColor: "var(--surface-muted)" }}>
          {[
            { id: "write" as const, icon: PenLine, label: "Write" },
            { id: "split" as const, icon: Columns2, label: "Split" },
            { id: "preview" as const, icon: Eye, label: "Preview" },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active ? "shadow-sm" : "opacity-70 hover:opacity-100"
                }`}
                style={{
                  backgroundColor: active ? "var(--surface)" : "transparent",
                  color: "var(--ink)",
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden text-xs sm:inline" style={{ color: "var(--ink-muted)" }}>
            ~{readMins} min read
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={() => submitWithStatus("draft")}
            className="rounded-full border px-4 py-2 text-xs font-semibold transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-50"
            style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
          >
            Save draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => submitWithStatus("published")}
            className="inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
            style={{ backgroundColor: "var(--accent)" }}
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {initialPost?.status === "published" ? "Update story" : "Publish"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-300 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Meta fields */}
      <div
        className="grid gap-4 rounded-2xl border p-5 md:grid-cols-12"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="md:col-span-8">
          <label className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
            Headline
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Write a compelling title..."
            className="font-editorial mt-1 w-full bg-transparent text-3xl font-medium outline-none sm:text-4xl"
            style={{ color: "var(--ink)" }}
          />
          <input
            type="text"
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="Optional subtitle or short excerpt..."
            className="mt-2 w-full bg-transparent text-base outline-none"
            style={{ color: "var(--ink-muted)" }}
          />
        </div>

        <div className="space-y-3 md:col-span-4 md:border-l md:pl-5" style={{ borderColor: "var(--border)" }}>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
              Category
            </label>
            <select
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
              className="mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg)",
                borderColor: "var(--border)",
                color: "var(--ink)",
              }}
            >
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Next.js, FastAPI, Essays"
              className="mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg)",
                borderColor: "var(--border)",
                color: "var(--ink)",
              }}
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs" style={{ color: "var(--ink-secondary)" }}>
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="rounded accent-amber-700"
            />
            Mark as featured story
          </label>
        </div>

        {/* Cover Image */}
        <div className="border-t pt-4 md:col-span-12" style={{ borderColor: "var(--border)" }}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-lg border px-3 py-2" style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}>
              <ImagePlus className="h-4 w-4 shrink-0" style={{ color: "var(--ink-muted)" }} />
              <input
                type="url"
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="Paste cover image URL (https://...) or upload"
                className="w-full bg-transparent text-sm outline-none"
                style={{ color: "var(--ink)" }}
              />
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleCoverUpload(file);
              }}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-50"
              style={{ borderColor: "var(--border)", color: "var(--ink)" }}
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              Upload cover
            </button>
          </div>
          {coverUrl && (
            <div className="mt-3 overflow-hidden rounded-xl border" style={{ borderColor: "var(--border)" }}>
              <img src={coverUrl} alt="Cover preview" className="h-44 w-full object-cover" />
            </div>
          )}
        </div>
      </div>

      {/* Formatting bar + editor panes */}
      <div
        className="overflow-hidden rounded-2xl border"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        {mode !== "preview" && (
          <div className="flex flex-wrap items-center gap-1 border-b px-3 py-2" style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}>
            {[
              { icon: Heading2, title: "Heading", fn: () => insertSnippet("\n## ", "\n", "Section heading") },
              { icon: Bold, title: "Bold", fn: () => insertSnippet("**", "**", "bold text") },
              { icon: Italic, title: "Italic", fn: () => insertSnippet("*", "*", "italic text") },
              { icon: Quote, title: "Quote", fn: () => insertSnippet("\n> ", "\n", "Memorable quote") },
              { icon: List, title: "List item", fn: () => insertSnippet("\n- ", "", "List item") },
              { icon: Code, title: "Code block", fn: () => insertSnippet("\n```python\n", "\n```\n", "print('hello')") },
              { icon: Link2, title: "Link", fn: () => insertSnippet("[", "](https://example.com)", "link label") },
            ].map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.title}
                  type="button"
                  title={btn.title}
                  onClick={btn.fn}
                  className="rounded-lg p-1.5 transition-colors hover:bg-[var(--surface)]"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        )}

        <div className={`grid min-h-[480px] ${mode === "split" ? "lg:grid-cols-2" : "grid-cols-1"}`}>
          {mode !== "preview" && (
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your story in Markdown..."
              className="min-h-[480px] w-full resize-y bg-transparent p-6 font-mono text-sm leading-relaxed outline-none"
              style={{
                color: "var(--ink)",
                borderRight: mode === "split" ? "1px solid var(--border)" : "none",
              }}
            />
          )}
          {mode !== "write" && (
            <div className="min-h-[480px] overflow-y-auto p-6 sm:p-8">
              {content.trim() ? (
                <MarkdownRenderer content={content} />
              ) : (
                <p className="font-editorial text-lg italic opacity-50" style={{ color: "var(--ink-muted)" }}>
                  Live preview appears here as you write...
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
