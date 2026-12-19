"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, Eye, ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { social } from "@/lib/social";
import type { MomentGroup } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { getInitials } from "@/lib/utils";

const MOMENT_COLORS = [
  { label: "Plum", value: "#491531" },
  { label: "Teal", value: "#1A6969" },
  { label: "Ochre", value: "#7A4B1E" },
  { label: "Obsidian", value: "#1B1C1B" },
];

function timeLeftLabel(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return "Expired";
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins}m left`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m left`;
}

export function MomentsBar() {
  const { user, profile } = useAuth();
  const [groups, setGroups] = useState<MomentGroup[]>([]);
  const [activeGroupIdx, setActiveGroupIdx] = useState<number | null>(null);
  const [activeMomentIdx, setActiveMomentIdx] = useState(0);
  const [composerOpen, setComposerOpen] = useState(false);

  // Composer state
  const [mediaType, setMediaType] = useState<"text" | "image">("text");
  const [caption, setCaption] = useState("");
  const [bgColor, setBgColor] = useState("#491531");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadGroups = async () => {
    try {
      const data = await social.listActiveMomentGroups();
      setGroups(data);
    } catch {
      // Ignore transient errors
    }
  };

  useEffect(() => {
    void loadGroups();
  }, [user?.id]);

  // Auto-advance active moment every 6 seconds
  useEffect(() => {
    if (activeGroupIdx === null) return;
    const grp = groups[activeGroupIdx];
    const current = grp?.moments[activeMomentIdx];
    if (current) {
      void social.markMomentViewed(current.id);
    }
    const timer = setTimeout(() => {
      handleNext();
    }, 6000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGroupIdx, activeMomentIdx]);

  const handleNext = () => {
    if (activeGroupIdx === null) return;
    const grp = groups[activeGroupIdx];
    if (activeMomentIdx + 1 < grp.moments.length) {
      setActiveMomentIdx((i) => i + 1);
    } else if (activeGroupIdx + 1 < groups.length) {
      setActiveGroupIdx((g) => (g ?? 0) + 1);
      setActiveMomentIdx(0);
    } else {
      setActiveGroupIdx(null);
      void loadGroups();
    }
  };

  const handlePrev = () => {
    if (activeGroupIdx === null) return;
    if (activeMomentIdx > 0) {
      setActiveMomentIdx((i) => i - 1);
    } else if (activeGroupIdx > 0) {
      const prevGrp = groups[activeGroupIdx - 1];
      setActiveGroupIdx(activeGroupIdx - 1);
      setActiveMomentIdx(Math.max(0, prevGrp.moments.length - 1));
    }
  };

  const handleUploadImage = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const res = await api.uploadImage(file);
      setImageUrl(res.url);
      setMediaType("image");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handlePublishMoment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mediaType === "text" && !caption.trim()) {
      setError("Write a short note for your Moment.");
      return;
    }
    if (mediaType === "image" && !imageUrl) {
      setError("Upload an image for your photo Moment.");
      return;
    }
    setPosting(true);
    setError(null);
    try {
      await social.createMoment({
        media_type: mediaType,
        media_url: mediaType === "image" ? imageUrl : null,
        caption,
        bg_color: bgColor,
      });
      setCaption("");
      setImageUrl(null);
      setMediaType("text");
      setComposerOpen(false);
      await loadGroups();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not share Moment.");
    } finally {
      setPosting(false);
    }
  };

  const handleDeleteMoment = async (id: string) => {
    try {
      await social.deleteMoment(id);
      setActiveGroupIdx(null);
      await loadGroups();
    } catch {
      // ignore
    }
  };

  const activeGroup = activeGroupIdx !== null ? groups[activeGroupIdx] : null;
  const activeMoment = activeGroup?.moments[activeMomentIdx];

  return (
    <>
      <section
        className="mb-8 rounded-[10px] border p-4"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-editorial text-lg font-bold" style={{ color: "var(--ink)" }}>
              Moments
            </h2>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
              style={{ backgroundColor: "var(--teal-soft)", color: "var(--teal-ink)" }}
            >
              <Clock className="h-2.5 w-2.5" /> 6h ephemeral
            </span>
          </div>
          <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            Disappear automatically after 6 hours
          </span>
        </div>

        <div className="flex items-start gap-4 overflow-x-auto pb-1">
          {/* Add Moment tile */}
          <button
            type="button"
            onClick={() => (user ? setComposerOpen(true) : (window.location.href = "/login"))}
            className="group flex shrink-0 flex-col items-center gap-1.5"
          >
            <div
              className="relative flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed transition-colors group-hover:border-[var(--accent)]"
              style={{ borderColor: "var(--border-strong)", backgroundColor: "var(--surface-muted)" }}
            >
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="h-full w-full rounded-full object-cover opacity-70" />
              ) : (
                <span className="font-editorial text-lg font-bold opacity-50" style={{ color: "var(--ink)" }}>
                  {profile ? getInitials(profile.display_name) : "+"}
                </span>
              )}
              <span
                className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2"
                style={{ backgroundColor: "var(--accent)", borderColor: "var(--surface)", color: "var(--accent-on)" }}
              >
                <Plus className="h-3.5 w-3.5" />
              </span>
            </div>
            <span className="max-w-[72px] truncate text-[11px] font-medium" style={{ color: "var(--ink-secondary)" }}>
              Your Moment
            </span>
          </button>

          {/* Active Moment Rings */}
          {groups.map((grp, idx) => (
            <button
              key={grp.author.id}
              type="button"
              onClick={() => {
                setActiveGroupIdx(idx);
                setActiveMomentIdx(0);
              }}
              className="flex shrink-0 flex-col items-center gap-1.5"
            >
              <div
                className="flex h-16 w-16 items-center justify-center rounded-full p-[3px]"
                style={{
                  background: grp.has_unseen
                    ? "linear-gradient(135deg, var(--accent), var(--teal))"
                    : "var(--border-strong)",
                }}
              >
                <div
                  className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 font-editorial text-base font-bold"
                  style={{
                    borderColor: "var(--surface)",
                    backgroundColor: "var(--surface-muted)",
                    color: "var(--ink)",
                  }}
                >
                  {grp.author.avatar_url ? (
                    <img src={grp.author.avatar_url} alt={grp.author.display_name} className="h-full w-full object-cover" />
                  ) : (
                    getInitials(grp.author.display_name)
                  )}
                </div>
              </div>
              <span className="max-w-[72px] truncate text-[11px] font-medium" style={{ color: "var(--ink)" }}>
                {grp.author.id === user?.id ? "You" : grp.author.display_name.split(" ")[0]}
              </span>
            </button>
          ))}

          {groups.length === 0 && (
            <div className="flex h-16 items-center px-2 text-xs" style={{ color: "var(--ink-muted)" }}>
              No active Moments yet — share a 6-hour status update.
            </div>
          )}
        </div>
      </section>

      {/* MOMENT COMPOSER MODAL */}
      {composerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm"
          onClick={() => setComposerOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[10px] border p-6 shadow-2xl"
            style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-editorial text-2xl font-bold" style={{ color: "var(--ink)" }}>
                  Share a Moment
                </h3>
                <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  Visible for 6 hours only, then disappears automatically.
                </p>
              </div>
              <button type="button" onClick={() => setComposerOpen(false)} className="rounded p-1 hover:bg-[var(--surface-muted)]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePublishMoment} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-1 rounded-[6px] p-1" style={{ backgroundColor: "var(--surface-muted)" }}>
                <button
                  type="button"
                  onClick={() => setMediaType("text")}
                  className="rounded-[4px] py-1.5 text-xs font-semibold"
                  style={{ backgroundColor: mediaType === "text" ? "var(--surface)" : "transparent", color: "var(--ink)" }}
                >
                  Text status
                </button>
                <button
                  type="button"
                  onClick={() => setMediaType("image")}
                  className="rounded-[4px] py-1.5 text-xs font-semibold"
                  style={{ backgroundColor: mediaType === "image" ? "var(--surface)" : "transparent", color: "var(--ink)" }}
                >
                  Photo Moment
                </button>
              </div>

              {mediaType === "text" ? (
                <>
                  <div
                    className="flex min-h-[200px] items-center justify-center rounded-[10px] p-6"
                    style={{ backgroundColor: bgColor }}
                  >
                    <textarea
                      rows={4}
                      maxLength={240}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="What's happening right now?"
                      className="font-editorial w-full resize-none bg-transparent text-center text-2xl font-semibold text-white placeholder-white/60 outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    {MOMENT_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => setBgColor(c.value)}
                        title={c.label}
                        className="h-7 w-7 rounded-full border-2"
                        style={{
                          backgroundColor: c.value,
                          borderColor: bgColor === c.value ? "var(--ink)" : "transparent",
                        }}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadImage(f);
                    }}
                  />
                  {imageUrl ? (
                    <img src={imageUrl} alt="Moment preview" className="max-h-64 w-full rounded-[10px] object-cover" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="flex h-44 w-full flex-col items-center justify-center gap-2 rounded-[10px] border-2 border-dashed text-xs font-medium"
                      style={{ borderColor: "var(--border-strong)", color: "var(--ink-muted)" }}
                    >
                      {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-6 w-6" />}
                      {uploading ? "Uploading..." : "Tap to choose photo"}
                    </button>
                  )}
                  <input
                    type="text"
                    maxLength={240}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Add a caption (optional)..."
                    className="w-full rounded-[6px] border px-3 py-2 text-sm outline-none"
                    style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                  />
                </div>
              )}

              {error && <p className="text-xs text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={posting || uploading}
                className="flex w-full items-center justify-center gap-2 rounded-[6px] py-2.5 text-sm font-semibold disabled:opacity-50"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
              >
                {posting && <Loader2 className="h-4 w-4 animate-spin" />}
                Post 6-hour Moment
              </button>
            </form>
          </div>
        </div>
      )}

      {/* FULLSCREEN MOMENT VIEWER */}
      {activeGroup && activeMoment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => {
            setActiveGroupIdx(null);
            void loadGroups();
          }}
        >
          <div
            className="relative flex h-[82vh] w-full max-w-sm flex-col overflow-hidden rounded-2xl shadow-2xl"
            style={{ backgroundColor: activeMoment.media_type === "image" ? "#111" : activeMoment.bg_color }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Progress bars */}
            <div className="absolute left-3 right-3 top-3 z-20 flex gap-1">
              {activeGroup.moments.map((m, i) => (
                <div key={m.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
                  <div
                    className="h-full bg-white transition-all duration-300"
                    style={{ width: i <= activeMomentIdx ? "100%" : "0%" }}
                  />
                </div>
              ))}
            </div>

            {/* Header */}
            <div className="absolute left-3 right-3 top-6 z-20 flex items-center justify-between text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
                  {getInitials(activeGroup.author.display_name)}
                </div>
                <div>
                  <p className="text-xs font-semibold leading-tight">{activeGroup.author.display_name}</p>
                  <p className="text-[10px] opacity-80">{timeLeftLabel(activeMoment.expires_at)}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {user?.id === activeGroup.author.id && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMoment(activeMoment.id)}
                    className="rounded-full bg-black/30 p-1.5 hover:bg-red-600"
                    aria-label="Delete moment"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveGroupIdx(null);
                    void loadGroups();
                  }}
                  className="rounded-full bg-black/30 p-1.5"
                  aria-label="Close moment viewer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            {activeMoment.media_type === "image" && activeMoment.media_url ? (
              <img src={activeMoment.media_url} alt={activeMoment.caption} className="h-full w-full object-cover" />
            ) : (
              <div className="flex flex-1 items-center justify-center p-8 text-center">
                <p className="font-editorial text-2xl font-semibold leading-snug text-white">
                  {activeMoment.caption}
                </p>
              </div>
            )}

            {activeMoment.media_type === "image" && activeMoment.caption && (
              <div className="absolute bottom-12 left-4 right-4 z-20 rounded-xl bg-black/60 px-4 py-2.5 text-center text-sm text-white backdrop-blur-sm">
                {activeMoment.caption}
              </div>
            )}

            {/* Views footer */}
            <div className="absolute bottom-3 left-4 z-20 flex items-center gap-1.5 text-xs text-white/80">
              <Eye className="h-3.5 w-3.5" /> {activeMoment.views_count} views
            </div>

            {/* Tap navigation */}
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous moment"
              className="absolute bottom-14 left-0 top-16 z-10 flex w-1/4 items-center justify-start pl-2 text-white/0 hover:text-white/70"
            >
              <ChevronLeft className="h-7 w-7" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next moment"
              className="absolute bottom-14 right-0 top-16 z-10 flex w-1/4 items-center justify-end pr-2 text-white/0 hover:text-white/70"
            >
              <ChevronRight className="h-7 w-7" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
