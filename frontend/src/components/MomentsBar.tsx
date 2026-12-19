"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, Eye, ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { social } from "@/lib/social";
import type { MomentGroup } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { getInitials } from "@/lib/utils";

const MOMENT_COLORS = [
  { label: "Abyssal Teal", value: "#004442" },
  { label: "Botanical Teal", value: "#0B5D5B" },
  { label: "Terracotta", value: "#5F2F16" },
  { label: "Obsidian", value: "#101414" },
];

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const RING_RADIUS = 30;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function remainingFraction(expiresAt: string): number {
  const diff = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0.06, Math.min(1, diff / SIX_HOURS_MS));
}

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

  const [mediaType, setMediaType] = useState<"text" | "image">("text");
  const [caption, setCaption] = useState("");
  const [bgColor, setBgColor] = useState("#004442");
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

  useEffect(() => {
    if (activeGroupIdx === null) return;
    const grp = groups[activeGroupIdx];
    const current = grp?.moments[activeMomentIdx];
    if (current) void social.markMomentViewed(current.id);
    const timer = setTimeout(() => handleNext(), 6000);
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
        className="animate-card-enter rounded-[16px] border p-4 sm:p-5"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-editorial text-xl font-bold" style={{ color: "var(--ink)" }}>
              Moments
            </h2>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium tabular-nums"
              style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
            >
              <Clock className="h-2.5 w-2.5" /> 6h arc
            </span>
          </div>
          <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            Ring arc shrinks in real time over 6 hours
          </span>
        </div>

        <div className="flex items-start gap-4 overflow-x-auto pb-1">
          {/* Add Moment tile */}
          <button
            type="button"
            onClick={() => (user ? setComposerOpen(true) : (window.location.href = "/login"))}
            className="spring-press group flex shrink-0 flex-col items-center gap-1.5"
          >
            <div className="relative flex h-[70px] w-[70px] items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 70 70">
                <circle
                  cx="35"
                  cy="35"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="var(--border-strong)"
                  strokeWidth="2"
                  strokeDasharray="5 5"
                />
              </svg>
              <div
                className="absolute inset-[8px] flex items-center justify-center overflow-hidden rounded-full font-editorial text-base font-bold transition-colors group-hover:bg-[var(--accent-soft)]"
                style={{ backgroundColor: "var(--surface-muted)", color: "var(--accent)" }}
              >
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt="" className="h-full w-full object-cover opacity-75" />
                ) : (
                  <Plus className="h-5 w-5" />
                )}
              </div>
              <span
                className="absolute bottom-0 right-0 flex h-5 w-5 items-center justify-center rounded-full border-2 text-[10px]"
                style={{ backgroundColor: "var(--accent)", borderColor: "var(--surface)", color: "var(--accent-on)" }}
              >
                <Plus className="h-3 w-3" />
              </span>
            </div>
            <span className="max-w-[74px] truncate text-[11px] font-semibold" style={{ color: "var(--ink-secondary)" }}>
              Your Moment
            </span>
          </button>

          {/* Sculptural SVG Arc Countdown Rings */}
          {groups.map((grp, idx) => {
            const latest = grp.moments[grp.moments.length - 1];
            const frac = remainingFraction(latest.expires_at);
            const dashOffset = RING_CIRCUMFERENCE * (1 - frac);
            return (
              <button
                key={grp.author.id}
                type="button"
                onClick={() => {
                  setActiveGroupIdx(idx);
                  setActiveMomentIdx(0);
                }}
                className="spring-press flex shrink-0 flex-col items-center gap-1.5"
              >
                <div className="relative flex h-[70px] w-[70px] items-center justify-center">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 70 70">
                    <circle
                      cx="35"
                      cy="35"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="var(--surface-container)"
                      strokeWidth="3"
                    />
                    <circle
                      cx="35"
                      cy="35"
                      r={RING_RADIUS}
                      fill="none"
                      stroke={grp.has_unseen ? "var(--accent)" : "var(--border-strong)"}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      strokeDashoffset={dashOffset}
                      className="moment-ring-arc"
                    />
                  </svg>
                  <div
                    className="absolute inset-[8px] flex items-center justify-center overflow-hidden rounded-full font-editorial text-sm font-bold"
                    style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
                  >
                    {grp.author.avatar_url ? (
                      <img src={grp.author.avatar_url} alt={grp.author.display_name} className="h-full w-full object-cover" />
                    ) : (
                      getInitials(grp.author.display_name)
                    )}
                  </div>
                  <span
                    className="absolute -bottom-0.5 rounded-full border px-1.5 py-[1px] font-mono text-[9px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      color: "var(--accent)",
                    }}
                  >
                    {timeLeftLabel(latest.expires_at).replace(" left", "")}
                  </span>
                </div>
                <span className="max-w-[74px] truncate text-[11px] font-medium" style={{ color: "var(--ink)" }}>
                  {grp.author.id === user?.id ? "You" : grp.author.display_name.split(" ")[0]}
                </span>
              </button>
            );
          })}

          {groups.length === 0 && (
            <div className="flex h-[70px] items-center px-3 text-xs leading-relaxed" style={{ color: "var(--ink-muted)" }}>
              No live Moments right now — share a calm 6-hour note or snapshot.
            </div>
          )}
        </div>
      </section>

      {/* COMPOSER MODAL */}
      {composerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm"
          onClick={() => setComposerOpen(false)}
        >
          <div
            className="animate-card-enter w-full max-w-md rounded-[20px] border p-6 shadow-2xl"
            style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-editorial text-2xl font-bold" style={{ color: "var(--ink)" }}>
                  Share a Moment
                </h3>
                <p className="font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                  Lives for exactly 6h · vanishes automatically
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="spring-press rounded-full p-1.5 hover:bg-[var(--surface-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePublishMoment} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-1 rounded-full p-1" style={{ backgroundColor: "var(--surface-muted)" }}>
                <button
                  type="button"
                  onClick={() => setMediaType("text")}
                  className="spring-press rounded-full py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: mediaType === "text" ? "var(--surface)" : "transparent",
                    color: "var(--ink)",
                  }}
                >
                  Text status
                </button>
                <button
                  type="button"
                  onClick={() => setMediaType("image")}
                  className="spring-press rounded-full py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: mediaType === "image" ? "var(--surface)" : "transparent",
                    color: "var(--ink)",
                  }}
                >
                  Photo Moment
                </button>
              </div>

              {mediaType === "text" ? (
                <>
                  <div
                    className="flex min-h-[210px] items-center justify-center rounded-[16px] p-6 transition-colors duration-200"
                    style={{ backgroundColor: bgColor }}
                  >
                    <textarea
                      rows={4}
                      maxLength={240}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="What's on your mind right now?"
                      className="font-editorial w-full resize-none bg-transparent text-center text-2xl font-semibold text-white placeholder-white/60 outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-center gap-2.5">
                    {MOMENT_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => setBgColor(c.value)}
                        title={c.label}
                        className="spring-press h-7 w-7 rounded-full border-2"
                        style={{
                          backgroundColor: c.value,
                          borderColor: bgColor === c.value ? "var(--accent)" : "transparent",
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
                    <img src={imageUrl} alt="" className="max-h-64 w-full rounded-[12px] object-cover" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="flex h-44 w-full flex-col items-center justify-center gap-2 rounded-[12px] border-2 border-dashed text-xs font-medium"
                      style={{ borderColor: "var(--border-strong)", color: "var(--ink-muted)" }}
                    >
                      {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-6 w-6" />}
                      {uploading ? "Uploading..." : "Choose photo"}
                    </button>
                  )}
                  <input
                    type="text"
                    maxLength={240}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Add a caption..."
                    className="w-full rounded-[12px] border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                    style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
                  />
                </div>
              )}

              {error && <p className="text-xs text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={posting || uploading}
                className="spring-press flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold disabled:opacity-50"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
              >
                {posting && <Loader2 className="h-4 w-4 animate-spin" />}
                Post 6-hour Moment
              </button>
            </form>
          </div>
        </div>
      )}

      {/* FULLSCREEN STORY VIEWER */}
      {activeGroup && activeMoment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f0f]/95 p-4 backdrop-blur-md"
          onClick={() => {
            setActiveGroupIdx(null);
            void loadGroups();
          }}
        >
          <div
            className="animate-card-enter relative flex h-[84vh] w-full max-w-[390px] flex-col overflow-hidden rounded-[24px] border border-white/15 shadow-2xl"
            style={{
              background:
                activeMoment.media_type === "image"
                  ? "#0b0f0f"
                  : `radial-gradient(circle at 20% 15%, rgba(142,211,207,0.22), transparent 55%), ${activeMoment.bg_color}`,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Animated progress bars */}
            <div className="absolute left-3.5 right-3.5 top-3.5 z-20 flex gap-1.5">
              {activeGroup.moments.map((m, i) => (
                <div key={m.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                  {i < activeMomentIdx ? (
                    <div className="h-full w-full bg-[#8ED3CF]" />
                  ) : i === activeMomentIdx ? (
                    <div key={`${m.id}-${activeMomentIdx}`} className="story-progress-fill h-full w-full bg-[#AAEFEC]" />
                  ) : null}
                </div>
              ))}
            </div>

            {/* Header */}
            <div className="absolute left-4 right-4 top-7 z-20 flex items-center justify-between text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-white/15 font-editorial text-xs font-bold">
                  {getInitials(activeGroup.author.display_name)}
                </div>
                <div>
                  <p className="text-xs font-semibold leading-tight">{activeGroup.author.display_name}</p>
                  <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 font-mono text-[10px] tabular-nums text-[#AAEFEC]">
                    <Clock className="h-2.5 w-2.5" /> {timeLeftLabel(activeMoment.expires_at)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {user?.id === activeGroup.author.id && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMoment(activeMoment.id)}
                    className="spring-press rounded-full bg-black/35 p-2 hover:bg-red-600"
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
                  className="spring-press rounded-full bg-black/35 p-2"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {activeMoment.media_type === "image" && activeMoment.media_url ? (
              <img src={activeMoment.media_url} alt={activeMoment.caption} className="h-full w-full object-cover" />
            ) : (
              <div className="flex flex-1 items-center justify-center px-8 text-center">
                <p className="font-editorial text-3xl font-semibold leading-snug text-white">
                  {activeMoment.caption}
                </p>
              </div>
            )}

            {activeMoment.media_type === "image" && activeMoment.caption && (
              <div className="absolute bottom-14 left-4 right-4 z-20 rounded-[14px] border border-white/15 bg-black/55 px-4 py-3 text-center text-sm text-white backdrop-blur-md">
                {activeMoment.caption}
              </div>
            )}

            <div className="absolute bottom-4 left-4 right-4 z-20 flex items-center justify-between text-xs text-white/85">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-3 py-1 font-mono text-[11px] tabular-nums backdrop-blur-sm">
                <Eye className="h-3.5 w-3.5 text-[#8ED3CF]" /> {activeMoment.views_count} views
              </span>
            </div>

            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous"
              className="absolute bottom-16 left-0 top-20 z-10 flex w-1/4 items-center justify-start pl-2 text-white/0 hover:text-white/75"
            >
              <ChevronLeft className="h-7 w-7" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next"
              className="absolute bottom-16 right-0 top-20 z-10 flex w-1/4 items-center justify-end pr-2 text-white/0 hover:text-white/75"
            >
              <ChevronRight className="h-7 w-7" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
