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

export function AudioCompanionPlayer({
  src,
  durationSeconds,
  label = "Listen to the 2-minute voice note summary",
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

  return (
    <div
      className="flex items-center gap-3.5 rounded-2xl border p-4"
      style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    >
      <audio ref={audioRef} src={src} preload="metadata" />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition-transform hover:scale-105"
        style={{ backgroundColor: "var(--accent)" }}
      >
        {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: "var(--ink)" }}>
          <Headphones className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
          <span className="truncate">{label}</span>
        </div>

        <div className="mt-2 flex items-center gap-2.5">
          <span className="w-9 font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
            {formatClock(current)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            step={0.1}
            value={Math.min(current, Math.max(duration, 1))}
            onChange={handleSeek}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full accent-amber-700"
            style={{ backgroundColor: "var(--surface-muted)" }}
            aria-label="Audio progress"
          />
          <span className="w-9 text-right font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
            {formatClock(duration)}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={cycleSpeed}
        className="shrink-0 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium hover:bg-[var(--surface-muted)]"
        style={{ borderColor: "var(--border)", color: "var(--ink-secondary)" }}
        aria-label="Playback speed"
      >
        {SPEEDS[speedIdx]}x
      </button>
    </div>
  );
}
