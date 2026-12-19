"use client";

import React, { useEffect, useRef, useState } from "react";
import { Headphones, Pause, Play } from "lucide-react";

interface AudioCompanionPlayerProps {
  src: string;
  durationSeconds?: number | null;
  label?: string;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const mins = Math.floor(sec / 60);
  const rem = Math.floor(sec % 60);
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

const SPEEDS = [1, 1.25, 1.5, 2];
const BAR_HEIGHTS = [0.35, 0.72, 0.5, 0.95, 0.6, 0.85, 0.42, 0.9, 0.55, 0.76, 0.4, 0.88, 0.52, 0.68];

export function AudioCompanionPlayer({
  src,
  durationSeconds,
  label = "Audio Companion · 2-min voice note",
}: AudioCompanionPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(durationSeconds || 0);
  const [speedIdx, setSpeedIdx] = useState(0);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onTime = () => setCurrent(el.currentTime);
    const onMeta = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) setDuration(el.duration);
    };
    const onEnd = () => setPlaying(false);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("ended", onEnd);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("loadedmetadata", onMeta);
      el.removeEventListener("ended", onEnd);
    };
  }, []);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      el.play().then(() => setPlaying(true)).catch(() => {});
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    const val = Number(e.target.value);
    setCurrent(val);
    if (el) el.currentTime = val;
  };

  const cycleSpeed = () => {
    const next = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(next);
    if (audioRef.current) audioRef.current.playbackRate = SPEEDS[next];
  };

  const progress = duration > 0 ? current / duration : 0;

  return (
    <div
      className="folio-frame-teal flex items-center gap-4 rounded-[16px] p-4 sm:p-5"
      style={{ backgroundColor: "var(--surface)" }}
    >
      <audio ref={audioRef} src={src} preload="metadata" />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className="spring-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
      >
        {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: "var(--accent)" }}>
            <Headphones className="h-3.5 w-3.5" />
            <span className="truncate">{label}</span>
          </span>
          {/* Live animated waveform */}
          <div className="hidden h-5 items-end gap-[3px] sm:flex" aria-hidden="true">
            {BAR_HEIGHTS.map((h, i) => {
              const active = i / BAR_HEIGHTS.length <= progress;
              return (
                <span
                  key={i}
                  className={`wave-bar w-[3px] rounded-full transition-colors ${playing ? "wave-bar-playing" : ""}`}
                  style={{
                    height: `${Math.round(h * 18)}px`,
                    animationDelay: `${i * 55}ms`,
                    backgroundColor: active || playing ? "var(--accent)" : "var(--border)",
                  }}
                />
              );
            })}
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2.5">
          <span className="w-9 font-mono text-[11px] tabular-nums" style={{ color: "var(--ink-muted)" }}>
            {formatClock(current)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            step={0.1}
            value={Math.min(current, Math.max(duration, 1))}
            onChange={handleSeek}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full"
            style={{ backgroundColor: "var(--accent-soft)", accentColor: "var(--accent)" }}
            aria-label="Audio progress"
          />
          <span className="w-9 text-right font-mono text-[11px] tabular-nums" style={{ color: "var(--ink-muted)" }}>
            {formatClock(duration)}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={cycleSpeed}
        className="spring-press shrink-0 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold tabular-nums hover:bg-[var(--accent-soft)]"
        style={{ borderColor: "var(--border)", color: "var(--accent)" }}
        aria-label="Playback speed"
      >
        {SPEEDS[speedIdx]}x
      </button>
    </div>
  );
}
