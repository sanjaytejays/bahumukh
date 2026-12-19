"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import LinkExt from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import Highlight from "@tiptap/extension-highlight";
import {
  Bold,
  Check,
  Code,
  Eye,
  Heading2,
  Heading3,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Mic,
  PenLine,
  Quote,
  Redo2,
  ShieldCheck,
  Sparkles,
  Square,
  Strikethrough,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Category, LanguageCode, PostDetail, PostInput, PostStatus } from "@/lib/types";
import { LANGUAGES, VERIFIED_ROLE_BADGES } from "@/lib/languages";
import { estimateReadingTime } from "@/lib/utils";
import { useAuth } from "./AuthProvider";
import { RichContentRenderer } from "./RichContentRenderer";
import { AudioCompanionPlayer } from "./AudioCompanionPlayer";
import { SponsorCard } from "./SponsorCard";

const MAX_PHOTOS = 4;
const MAX_AUDIO_SECONDS = 120;

interface RichTextEditorProps {
  initialPost?: PostDetail;
  onSave: (payload: PostInput) => Promise<PostDetail | void>;
  saving: boolean;
}

function countHtmlImages(html: string): number {
  const matches = html.match(/<img\b[^>]*>/gi);
  return matches ? matches.length : 0;
}

export function RichTextEditor({ initialPost, onSave, saving }: RichTextEditorProps) {
  const { accessToken, profile } = useAuth();
  const draftStorageKey = initialPost
    ? `bahumukh-draft-edit-${initialPost.id}`
    : "bahumukh-draft-new";

  const [title, setTitle] = useState(initialPost?.title ?? "");
  const [excerpt, setExcerpt] = useState(initialPost?.excerpt ?? "");
  const [content, setContent] = useState(initialPost?.content ?? "");
  const [language, setLanguage] = useState<LanguageCode>(initialPost?.language ?? "en");
  const [categorySlug, setCategorySlug] = useState(initialPost?.category?.slug ?? "");
  const [tagsInput, setTagsInput] = useState(
    initialPost?.tags.map((t) => t.name).join(", ") ?? ""
  );
  const [photoUrls, setPhotoUrls] = useState<string[]>(() => {
    if (initialPost?.photo_urls?.length) return initialPost.photo_urls.slice(0, MAX_PHOTOS);
    return initialPost?.cover_image_url ? [initialPost.cover_image_url] : [];
  });
  const [isFeatured, setIsFeatured] = useState(initialPost?.is_featured ?? false);

  // Anonymous / Pseudonymous
  const [isAnonymous, setIsAnonymous] = useState(initialPost?.is_anonymous ?? false);
  const [pseudonym, setPseudonym] = useState(initialPost?.pseudonym ?? "");
  const [verifiedRoleBadge, setVerifiedRoleBadge] = useState(
    initialPost?.verified_role_badge ?? profile?.verified_role_badge ?? ""
  );

  // Audio companion
  const [audioUrl, setAudioUrl] = useState(initialPost?.audio_url ?? "");
  const [audioDuration, setAudioDuration] = useState<number | null>(
    initialPost?.audio_duration_seconds ?? null
  );
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioFileRef = useRef<HTMLInputElement>(null);

  // Sponsor section
  const [sponsorEnabled, setSponsorEnabled] = useState(
    Boolean(initialPost?.sponsor_name || initialPost?.sponsor_url || initialPost?.sponsor_image_url)
  );
  const [sponsorName, setSponsorName] = useState(initialPost?.sponsor_name ?? "");
  const [sponsorDescription, setSponsorDescription] = useState(
    initialPost?.sponsor_description ?? ""
  );
  const [sponsorUrl, setSponsorUrl] = useState(initialPost?.sponsor_url ?? "");
  const [sponsorImageUrl, setSponsorImageUrl] = useState(initialPost?.sponsor_image_url ?? "");
  const [sponsorCtaLabel, setSponsorCtaLabel] = useState(
    initialPost?.sponsor_cta_label ?? "Learn more"
  );

  // Editor state
  const [categories, setCategories] = useState<Category[]>([]);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingSponsorImg, setUploadingSponsorImg] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(initialPost?.id ?? null);
  const [photoInputUrl, setPhotoInputUrl] = useState("");
  const galleryFileRef = useRef<HTMLInputElement>(null);
  const inlineFileRef = useRef<HTMLInputElement>(null);
  const sponsorFileRef = useRef<HTMLInputElement>(null);
  const hydratedRef = useRef(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Underline,
      Highlight,
      Image.configure({
        HTMLAttributes: { class: "rounded-xl max-w-full h-auto my-6 border border-[var(--border)]" },
      }),
      LinkExt.configure({
        openOnClick: false,
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
      }),
      Placeholder.configure({
        placeholder:
          "Start your story here... Write candidly, add formatting, drop up to 4 photos, or record a 2-minute voice note summary.",
      }),
    ],
    content: initialPost?.content ?? "",
    editorProps: {
      attributes: {
        class: "prose-editorial max-w-none p-6 sm:p-8 focus:outline-none",
      },
    },
    onUpdate: ({ editor: ed }) => {
      setContent(ed.getHTML());
    },
  });

  // Load categories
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

  // Restore unsaved localStorage draft on new post mount
  useEffect(() => {
    if (initialPost || hydratedRef.current || !editor) return;
    hydratedRef.current = true;
    try {
      const raw = window.localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.title || saved.content) {
        if (saved.title) setTitle(saved.title);
        if (saved.excerpt) setExcerpt(saved.excerpt);
        if (saved.content) {
          setContent(saved.content);
          editor.commands.setContent(saved.content);
        }
        if (saved.language) setLanguage(saved.language);
        if (saved.categorySlug) setCategorySlug(saved.categorySlug);
        if (saved.tagsInput) setTagsInput(saved.tagsInput);
        if (Array.isArray(saved.photoUrls)) setPhotoUrls(saved.photoUrls.slice(0, MAX_PHOTOS));
        if (typeof saved.isAnonymous === "boolean") setIsAnonymous(saved.isAnonymous);
        if (saved.pseudonym) setPseudonym(saved.pseudonym);
        if (saved.verifiedRoleBadge) setVerifiedRoleBadge(saved.verifiedRoleBadge);
        if (saved.audioUrl) setAudioUrl(saved.audioUrl);
        if (saved.audioDuration) setAudioDuration(saved.audioDuration);
        if (saved.sponsorName || saved.sponsorUrl) {
          setSponsorEnabled(true);
          setSponsorName(saved.sponsorName || "");
          setSponsorDescription(saved.sponsorDescription || "");
          setSponsorUrl(saved.sponsorUrl || "");
          setSponsorImageUrl(saved.sponsorImageUrl || "");
          setSponsorCtaLabel(saved.sponsorCtaLabel || "Learn more");
        }
        setRestoredDraft(true);
      }
    } catch {
      // Ignore corrupt local draft
    }
  }, [draftStorageKey, editor, initialPost]);

  const buildPayload = useCallback(
    (status: PostStatus): PostInput => {
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 6);

      return {
        title: title.trim(),
        excerpt: excerpt.trim() || undefined,
        content,
        content_format: "html",
        language,
        cover_image_url: photoUrls[0] || null,
        photo_urls: photoUrls.slice(0, MAX_PHOTOS),
        category_slug: categorySlug || null,
        tags,
        status,
        is_featured: isFeatured,
        is_anonymous: isAnonymous,
        pseudonym: isAnonymous ? pseudonym.trim() || "Anonymous Contributor" : null,
        verified_role_badge: verifiedRoleBadge.trim() || null,
        audio_url: audioUrl.trim() || null,
        audio_duration_seconds: audioDuration,
        sponsor_name: sponsorEnabled ? sponsorName.trim() || null : null,
        sponsor_description: sponsorEnabled ? sponsorDescription.trim() || null : null,
        sponsor_url: sponsorEnabled ? sponsorUrl.trim() || null : null,
        sponsor_image_url: sponsorEnabled ? sponsorImageUrl.trim() || null : null,
        sponsor_cta_label: sponsorEnabled ? sponsorCtaLabel.trim() || "Learn more" : "Learn more",
      };
    },
    [
      audioDuration, audioUrl, categorySlug, content, excerpt, isAnonymous,
      isFeatured, language, photoUrls, pseudonym, sponsorCtaLabel,
      sponsorDescription, sponsorEnabled, sponsorImageUrl, sponsorName,
      sponsorUrl, tagsInput, title, verifiedRoleBadge,
    ]
  );

  // Debounced auto-save to localStorage (+ optional backend sync for drafts)
  useEffect(() => {
    if (!title.trim() && content.replace(/<[^>]+>/g, "").trim().length < 5) return;
    setAutoSaveState("saving");
    const timer = setTimeout(async () => {
      try {
        window.localStorage.setItem(
          draftStorageKey,
          JSON.stringify({
            title, excerpt, content, language, categorySlug, tagsInput,
            photoUrls, isAnonymous, pseudonym, verifiedRoleBadge,
            audioUrl, audioDuration,
            sponsorName: sponsorEnabled ? sponsorName : "",
            sponsorDescription: sponsorEnabled ? sponsorDescription : "",
            sponsorUrl: sponsorEnabled ? sponsorUrl : "",
            sponsorImageUrl: sponsorEnabled ? sponsorImageUrl : "",
            sponsorCtaLabel,
          })
        );

        // If user is authenticated and editing an existing draft (not yet published), sync to Supabase
        if (
          accessToken &&
          activeDraftId &&
          initialPost?.status !== "published" &&
          title.trim().length >= 3 &&
          content.trim().length >= 10
        ) {
          await api.updatePost(activeDraftId, buildPayload("draft"), accessToken);
        }

        const now = new Date();
        setLastSavedAt(
          now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        );
        setAutoSaveState("saved");
      } catch {
        setAutoSaveState("saved");
      }
    }, 2200);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    title, excerpt, content, language, categorySlug, tagsInput, photoUrls,
    isAnonymous, pseudonym, verifiedRoleBadge, audioUrl, audioDuration,
    sponsorEnabled, sponsorName, sponsorDescription, sponsorUrl,
    sponsorImageUrl, sponsorCtaLabel,
  ]);

  // Photo counting
  const inlineImageCount = countHtmlImages(content);
  const usedPhotoSlots = Math.max(photoUrls.length, inlineImageCount);

  const handleUploadGalleryPhoto = async (file: File) => {
    if (photoUrls.length >= MAX_PHOTOS) {
      setError(`Maximum ${MAX_PHOTOS} photos allowed per post.`);
      return;
    }
    if (!accessToken) {
      setError("Sign in to upload photos to Supabase Storage.");
      return;
    }
    setUploadingPhoto(true);
    setError(null);
    try {
      const res = await api.uploadImage(file, accessToken);
      setPhotoUrls((prev) => [...prev, res.url].slice(0, MAX_PHOTOS));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Photo upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddPhotoUrl = () => {
    const trimmed = photoInputUrl.trim();
    if (!trimmed) return;
    if (!(trimmed.startsWith("https://") || trimmed.startsWith("http://"))) {
      setError("Photo URL must start with http:// or https://");
      return;
    }
    if (photoUrls.length >= MAX_PHOTOS) {
      setError(`Maximum ${MAX_PHOTOS} photos allowed per post.`);
      return;
    }
    if (!photoUrls.includes(trimmed)) {
      setPhotoUrls((prev) => [...prev, trimmed].slice(0, MAX_PHOTOS));
    }
    setPhotoInputUrl("");
    setError(null);
  };

  const handleInsertInlinePhoto = async (file: File) => {
    if (!editor) return;
    if (inlineImageCount >= MAX_PHOTOS) {
      setError(`Posts can contain at most ${MAX_PHOTOS} inline photos.`);
      return;
    }
    if (!accessToken) {
      setError("Sign in to insert uploaded photos.");
      return;
    }
    setUploadingPhoto(true);
    setError(null);
    try {
      const res = await api.uploadImage(file, accessToken);
      editor.chain().focus().setImage({ src: res.url, alt: file.name }).run();
      setPhotoUrls((prev) => (prev.length < MAX_PHOTOS && !prev.includes(res.url) ? [...prev, res.url] : prev));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Image upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleUploadSponsorImage = async (file: File) => {
    if (!accessToken) {
      setError("Sign in to upload sponsor artwork.");
      return;
    }
    setUploadingSponsorImg(true);
    setError(null);
    try {
      const res = await api.uploadImage(file, accessToken);
      setSponsorImageUrl(res.url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sponsor image upload failed.");
    } finally {
      setUploadingSponsorImg(false);
    }
  };

  // Audio recording (max 120 seconds)
  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    setRecording(false);
  }, []);

  const startRecording = async () => {
    if (!accessToken) {
      setError("Sign in to record and attach a voice note.");
      return;
    }
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      let elapsed = 0;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const file = new File([blob], `voice-note-${Date.now()}.webm`, { type: "audio/webm" });
        setUploadingAudio(true);
        try {
          const res = await api.uploadAudio(file, accessToken);
          setAudioUrl(res.url);
          setAudioDuration(Math.min(elapsed, MAX_AUDIO_SECONDS));
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "Could not upload recorded voice note.");
        } finally {
          setUploadingAudio(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        elapsed += 1;
        setRecordSeconds(elapsed);
        if (elapsed >= MAX_AUDIO_SECONDS) stopRecording();
      }, 1000);
    } catch {
      setError("Microphone access denied or unavailable in this browser.");
    }
  };

  const handleUploadAudioFile = async (file: File) => {
    if (!accessToken) {
      setError("Sign in to upload an audio companion.");
      return;
    }
    setUploadingAudio(true);
    setError(null);
    try {
      const res = await api.uploadAudio(file, accessToken);
      setAudioUrl(res.url);
      setAudioDuration(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Audio upload failed.");
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleSetLink = () => {
    if (!editor) return;
    const prev = editor.getAttributes("link").href || "";
    const url = window.prompt("Enter link URL (https://...)", prev);
    if (url === null) return;
    if (url.trim() === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      setError("Link URL must start with http:// or https://");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  const submit = async (status: PostStatus) => {
    setError(null);
    if (title.trim().length < 3) {
      setError("Please add a headline (at least 3 characters).");
      return;
    }
    if (content.replace(/<[^>]+>/g, "").trim().length < 10) {
      setError("Write at least a sentence before saving.");
      return;
    }
    if (photoUrls.length > MAX_PHOTOS || inlineImageCount > MAX_PHOTOS) {
      setError(`Maximum ${MAX_PHOTOS} photos allowed per post.`);
      return;
    }
    try {
      const result = await onSave(buildPayload(status));
      if (result?.id) setActiveDraftId(result.id);
      if (status === "published") {
        window.localStorage.removeItem(draftStorageKey);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save story.");
    }
  };

  const readMins = estimateReadingTime(content);

  return (
    <div className="space-y-6">
      {/* Top sticky action bar */}
      <div
        className="sticky top-16 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3 backdrop-blur-md"
        style={{
          backgroundColor: "color-mix(in srgb, var(--surface) 92%, transparent)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 rounded-xl p-1" style={{ backgroundColor: "var(--surface-muted)" }}>
            <button
              type="button"
              onClick={() => setMode("write")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: mode === "write" ? "var(--surface)" : "transparent",
                color: "var(--ink)",
              }}
            >
              <PenLine className="h-3.5 w-3.5" /> Write
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: mode === "preview" ? "var(--surface)" : "transparent",
                color: "var(--ink)",
              }}
            >
              <Eye className="h-3.5 w-3.5" /> Preview
            </button>
          </div>

          <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
            {autoSaveState === "saving" && "Auto-saving draft…"}
            {autoSaveState === "saved" && (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <Check className="h-3 w-3" /> Saved {lastSavedAt}
              </span>
            )}
            {autoSaveState === "idle" && `~${readMins} min read`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="hidden rounded-full border px-2.5 py-1 text-[11px] font-medium sm:inline-flex"
            style={{
              borderColor: usedPhotoSlots >= MAX_PHOTOS ? "var(--accent)" : "var(--border)",
              color: usedPhotoSlots >= MAX_PHOTOS ? "var(--accent)" : "var(--ink-muted)",
            }}
          >
            {usedPhotoSlots} / {MAX_PHOTOS} photos
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={() => submit("draft")}
            className="rounded-[6px] border px-4 py-2 text-xs font-semibold transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-50"
            style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
          >
            Save draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => submit("published")}
            className="inline-flex items-center gap-1.5 rounded-[6px] px-5 py-2 text-xs font-semibold transition-opacity hover:opacity-95 disabled:opacity-50"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {initialPost?.status === "published" ? "Update story" : "Publish story"}
          </button>
        </div>
      </div>

      {restoredDraft && (
        <div
          className="flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs"
          style={{ backgroundColor: "var(--accent-soft)", borderColor: "var(--border)", color: "var(--accent-ink)" }}
        >
          <span>Restored your auto-saved draft from this browser.</span>
          <button
            type="button"
            onClick={() => {
              window.localStorage.removeItem(draftStorageKey);
              setTitle("");
              setExcerpt("");
              setContent("");
              editor?.commands.clearContent();
              setRestoredDraft(false);
            }}
            className="font-semibold underline"
          >
            Discard
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-300 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {mode === "preview" ? (
        /* CLEAN PREVIEW MODE */
        <article
          className="mx-auto max-w-3xl rounded-3xl border px-6 py-10 sm:px-10"
          style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
        >
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--accent)" }}>
            Preview · {LANGUAGES.find((l) => l.code === language)?.label}
          </p>
          <h1 className="font-editorial mt-2 text-4xl font-medium leading-tight sm:text-5xl" style={{ color: "var(--ink)" }}>
            {title || "Untitled story"}
          </h1>
          {excerpt && (
            <p className="font-editorial mt-3 text-xl opacity-80" style={{ color: "var(--ink-secondary)" }}>
              {excerpt}
            </p>
          )}
          <div className="mt-5 flex items-center gap-2 text-sm" style={{ color: "var(--ink-muted)" }}>
            <span className="font-semibold" style={{ color: "var(--ink)" }}>
              {isAnonymous ? pseudonym.trim() || "Anonymous Contributor" : profile?.display_name || "You"}
            </span>
            {verifiedRoleBadge && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
              >
                <ShieldCheck className="h-3 w-3" /> {verifiedRoleBadge}
              </span>
            )}
            <span>· {readMins} min read</span>
          </div>

          {audioUrl && (
            <div className="mt-6">
              <AudioCompanionPlayer src={audioUrl} durationSeconds={audioDuration} />
            </div>
          )}

          {photoUrls[0] && (
            <img
              src={photoUrls[0]}
              alt={title}
              className="mt-7 max-h-[460px] w-full rounded-2xl border object-cover"
              style={{ borderColor: "var(--border)" }}
            />
          )}

          <div className="mt-8">
            <RichContentRenderer content={content || "<p><em>Start writing to see your preview…</em></p>"} format="html" />
          </div>

          {photoUrls.length > 1 && (
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {photoUrls.slice(1).map((u) => (
                <img key={u} src={u} alt="" className="h-52 w-full rounded-xl border object-cover" style={{ borderColor: "var(--border)" }} />
              ))}
            </div>
          )}

          {sponsorEnabled && (sponsorName || sponsorDescription || sponsorImageUrl) && (
            <div className="mt-10">
              <SponsorCard
                name={sponsorName}
                description={sponsorDescription}
                url={sponsorUrl}
                imageUrl={sponsorImageUrl}
                ctaLabel={sponsorCtaLabel}
              />
            </div>
          )}
        </article>
      ) : (
        /* WRITE MODE */
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Main Tiptap Canvas */}
          <div className="space-y-5 lg:col-span-8">
            <div
              className="rounded-2xl border p-6"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Write a compelling headline..."
                className="font-editorial w-full bg-transparent text-3xl font-medium outline-none sm:text-4xl"
                style={{ color: "var(--ink)" }}
              />
              <input
                type="text"
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Short subtitle or takeaway (shown in feed & email newsletter)..."
                className="mt-3 w-full bg-transparent text-base outline-none"
                style={{ color: "var(--ink-muted)" }}
              />
            </div>

            {/* Tiptap Toolbar + Surface */}
            <div
              className="overflow-hidden rounded-2xl border"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div
                className="flex flex-wrap items-center gap-0.5 border-b px-3 py-2"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
              >
                {[
                  { icon: Heading2, title: "Heading 2", active: editor?.isActive("heading", { level: 2 }), fn: () => editor?.chain().focus().toggleHeading({ level: 2 }).run() },
                  { icon: Heading3, title: "Heading 3", active: editor?.isActive("heading", { level: 3 }), fn: () => editor?.chain().focus().toggleHeading({ level: 3 }).run() },
                  { icon: Bold, title: "Bold", active: editor?.isActive("bold"), fn: () => editor?.chain().focus().toggleBold().run() },
                  { icon: Italic, title: "Italic", active: editor?.isActive("italic"), fn: () => editor?.chain().focus().toggleItalic().run() },
                  { icon: UnderlineIcon, title: "Underline", active: editor?.isActive("underline"), fn: () => editor?.chain().focus().toggleUnderline().run() },
                  { icon: Strikethrough, title: "Strike", active: editor?.isActive("strike"), fn: () => editor?.chain().focus().toggleStrike().run() },
                  { icon: Highlighter, title: "Highlight", active: editor?.isActive("highlight"), fn: () => editor?.chain().focus().toggleHighlight().run() },
                  { icon: List, title: "Bullet list", active: editor?.isActive("bulletList"), fn: () => editor?.chain().focus().toggleBulletList().run() },
                  { icon: ListOrdered, title: "Numbered list", active: editor?.isActive("orderedList"), fn: () => editor?.chain().focus().toggleOrderedList().run() },
                  { icon: Quote, title: "Blockquote", active: editor?.isActive("blockquote"), fn: () => editor?.chain().focus().toggleBlockquote().run() },
                  { icon: Code, title: "Code block", active: editor?.isActive("codeBlock"), fn: () => editor?.chain().focus().toggleCodeBlock().run() },
                  { icon: Link2, title: "Add link", active: editor?.isActive("link"), fn: handleSetLink },
                ].map((btn) => {
                  const Icon = btn.icon;
                  return (
                    <button
                      key={btn.title}
                      type="button"
                      title={btn.title}
                      onClick={btn.fn}
                      className="rounded-lg p-2 transition-colors"
                      style={{
                        backgroundColor: btn.active ? "var(--accent-soft)" : "transparent",
                        color: btn.active ? "var(--accent-ink)" : "var(--ink-secondary)",
                      }}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}

                <div className="mx-1 h-5 w-px" style={{ backgroundColor: "var(--border-strong)" }} />

                <input
                  ref={inlineFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleInsertInlinePhoto(file);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  title={`Insert photo (${inlineImageCount}/${MAX_PHOTOS})`}
                  disabled={uploadingPhoto || inlineImageCount >= MAX_PHOTOS}
                  onClick={() => inlineFileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium disabled:opacity-40"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  <ImagePlus className="h-4 w-4" />
                  <span className="hidden sm:inline">Photo</span>
                </button>

                <div className="ml-auto flex items-center gap-0.5">
                  <button
                    type="button"
                    title="Undo"
                    onClick={() => editor?.chain().focus().undo().run()}
                    className="rounded-lg p-2 hover:bg-[var(--surface)]"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    <Undo2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title="Redo"
                    onClick={() => editor?.chain().focus().redo().run()}
                    className="rounded-lg p-2 hover:bg-[var(--surface)]"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    <Redo2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <EditorContent editor={editor} />
            </div>
          </div>

          {/* Right Settings Sidebar */}
          <div className="space-y-5 lg:col-span-4">
            {/* Publishing Metadata */}
            <div className="space-y-3.5 rounded-2xl border p-5" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
              <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                Publishing Details
              </h3>

              <div>
                <label className="text-xs font-medium" style={{ color: "var(--ink-secondary)" }}>Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label} ({l.native})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium" style={{ color: "var(--ink-secondary)" }}>Category / Niche</label>
                <select
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value)}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                >
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium" style={{ color: "var(--ink-secondary)" }}>Tags (comma separated)</label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Startup, Post-Mortem, Career"
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs" style={{ color: "var(--ink-secondary)" }}>
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="accent-amber-700"
                />
                Feature on homepage hero
              </label>
            </div>

            {/* Anonymous / Pseudonymous Long-Form */}
            <div className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" style={{ color: "var(--accent)" }} />
                  <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                    Pseudonymous Mode
                  </h3>
                </div>
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="h-4 w-4 accent-amber-700"
                  aria-label="Publish anonymously"
                />
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--ink-muted)" }}>
                Hide your real name, username, and profile link publicly while keeping your story linked to your private Studio.
              </p>

              {isAnonymous && (
                <div className="space-y-2.5 pt-1">
                  <input
                    type="text"
                    value={pseudonym}
                    onChange={(e) => setPseudonym(e.target.value)}
                    placeholder="Pseudonym (e.g. Staff Engineer @ Series B)"
                    maxLength={48}
                    className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                    style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                  />
                  <select
                    value={verifiedRoleBadge}
                    onChange={(e) => setVerifiedRoleBadge(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                    style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                  >
                    <option value="">No role badge</option>
                    {VERIFIED_ROLE_BADGES.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Photos (Strictly Max 4) */}
            <div className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  Post Photos
                </h3>
                <span className="font-mono text-[11px] font-semibold" style={{ color: photoUrls.length >= MAX_PHOTOS ? "var(--accent)" : "var(--ink-muted)" }}>
                  {photoUrls.length} / {MAX_PHOTOS}
                </span>
              </div>
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                First photo becomes the cover image. Up to 4 photos allowed per post.
              </p>

              {photoUrls.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {photoUrls.map((url, idx) => (
                    <div key={url} className="group relative overflow-hidden rounded-lg border" style={{ borderColor: "var(--border)" }}>
                      <img src={url} alt={`Post photo ${idx + 1}`} className="h-20 w-full object-cover" />
                      {idx === 0 && (
                        <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                          Cover
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setPhotoUrls((prev) => prev.filter((u) => u !== url))}
                        className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white opacity-90 hover:bg-red-600"
                        aria-label="Remove photo"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {photoUrls.length < MAX_PHOTOS && (
                <>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={photoInputUrl}
                      onChange={(e) => setPhotoInputUrl(e.target.value)}
                      placeholder="https://... image URL"
                      className="flex-1 rounded-xl border px-3 py-2 text-xs outline-none"
                      style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                    />
                    <button
                      type="button"
                      onClick={handleAddPhotoUrl}
                      className="rounded-xl border px-3 py-2 text-xs font-medium hover:bg-[var(--surface-muted)]"
                      style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
                    >
                      Add
                    </button>
                  </div>

                  <input
                    ref={galleryFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadGalleryPhoto(f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => galleryFileRef.current?.click()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-[var(--surface-muted)] disabled:opacity-50"
                    style={{ borderColor: "var(--border)", color: "var(--ink-secondary)" }}
                  >
                    {uploadingPhoto ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    Upload to Supabase Storage
                  </button>
                </>
              )}
            </div>

            {/* Audio Companion (≤ 2 min voice note) */}
            <div className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="flex items-center gap-2">
                <Mic className="h-4 w-4" style={{ color: "var(--accent)" }} />
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  Audio Companion (max 2 min)
                </h3>
              </div>
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                Record or upload a quick voice note summarizing this piece for commuters.
              </p>

              {audioUrl ? (
                <div className="space-y-2">
                  <AudioCompanionPlayer src={audioUrl} durationSeconds={audioDuration} label="Voice note attached" />
                  <button
                    type="button"
                    onClick={() => {
                      setAudioUrl("");
                      setAudioDuration(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove audio note
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {recording ? (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white"
                    >
                      <Square className="h-3 w-3 fill-current" /> Stop ({recordSeconds}s / 120s)
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingAudio}
                      onClick={startRecording}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                      style={{ backgroundColor: "var(--accent)" }}
                    >
                      {uploadingAudio ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mic className="h-3.5 w-3.5" />}
                      Record
                    </button>
                  )}

                  <input
                    ref={audioFileRef}
                    type="file"
                    accept="audio/mpeg,audio/mp4,audio/m4a,audio/wav,audio/ogg,audio/webm"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadAudioFile(f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingAudio || recording}
                    onClick={() => audioFileRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-[var(--surface-muted)] disabled:opacity-50"
                    style={{ borderColor: "var(--border)", color: "var(--ink-secondary)" }}
                  >
                    <Upload className="h-3.5 w-3.5" /> Upload
                  </button>
                </div>
              )}
            </div>

            {/* Sponsor Section */}
            <div className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />
                  <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                    Sponsor Section
                  </h3>
                </div>
                <input
                  type="checkbox"
                  checked={sponsorEnabled}
                  onChange={(e) => setSponsorEnabled(e.target.checked)}
                  className="h-4 w-4 accent-amber-700"
                  aria-label="Enable sponsor section"
                />
              </div>

              {sponsorEnabled && (
                <div className="space-y-2.5 pt-1">
                  <input
                    type="text"
                    value={sponsorName}
                    onChange={(e) => setSponsorName(e.target.value)}
                    placeholder="Sponsor name"
                    maxLength={80}
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                    style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                  />
                  <textarea
                    rows={2}
                    value={sponsorDescription}
                    onChange={(e) => setSponsorDescription(e.target.value)}
                    placeholder="Brief sponsor message..."
                    maxLength={280}
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                    style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                  />
                  <input
                    type="url"
                    value={sponsorUrl}
                    onChange={(e) => setSponsorUrl(e.target.value)}
                    placeholder="https://sponsor-website.com"
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                    style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                  />
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={sponsorImageUrl}
                      onChange={(e) => setSponsorImageUrl(e.target.value)}
                      placeholder="Sponsor photo URL"
                      className="flex-1 rounded-xl border px-3 py-2 text-xs outline-none"
                      style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                    />
                    <input
                      ref={sponsorFileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadSponsorImage(f);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingSponsorImg}
                      onClick={() => sponsorFileRef.current?.click()}
                      className="rounded-xl border px-3 py-2 text-xs"
                      style={{ borderColor: "var(--border)", color: "var(--ink-secondary)" }}
                    >
                      {uploadingSponsorImg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={sponsorCtaLabel}
                    onChange={(e) => setSponsorCtaLabel(e.target.value)}
                    placeholder="Button label (e.g. Visit sponsor)"
                    maxLength={32}
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                    style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
