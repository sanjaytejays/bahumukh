"use client";

import React, { useEffect, useState } from "react";
import { Info, X } from "lucide-react";
import { api } from "@/lib/api";

export function DemoBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const dismissed = window.sessionStorage.getItem("bahumukh-demo-banner-dismissed");
    if (dismissed) return;
    api
      .health()
      .then((h) => {
        if (h.mode === "demo") setVisible(true);
      })
      .catch(() => {
        // Ignore if backend is still booting
      });
  }, []);

  if (!visible) return null;

  return (
    <div
      className="border-b px-4 py-2 text-xs sm:text-sm"
      style={{
        backgroundColor: "var(--accent-soft)",
        borderColor: "var(--border)",
        color: "var(--accent-ink)",
      }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 shrink-0" />
          <span>
            <strong>Preview mode:</strong> Showing curated editorial stories. Connect your Supabase keys in{" "}
            <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">backend/.env</code> and{" "}
            <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">frontend/.env.local</code>{" "}
            to enable Auth, publishing, and Postgres storage.
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setVisible(false);
            window.sessionStorage.setItem("bahumukh-demo-banner-dismissed", "1");
          }}
          aria-label="Dismiss preview banner"
          className="rounded p-1 opacity-70 transition hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
