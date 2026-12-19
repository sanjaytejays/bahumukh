import React from "react";
import Link from "next/link";
import { BrandMark } from "./BrandMark";

export function Footer() {
  return (
    <footer
      className="mt-14 border-t px-4 py-10 pb-28 lg:px-0 lg:pb-10"
      style={{ borderColor: "var(--border)" }}
    >
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
        <div>
          <BrandMark compact />
          <p className="mt-2 max-w-md text-xs leading-relaxed" style={{ color: "var(--ink-muted)" }}>
            6-hour ephemeral Moments, 500-character Thoughts, and long-form multilingual Articles with Audio Companions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-medium" style={{ color: "var(--ink-secondary)" }}>
          <Link href="/" className="hover:text-[var(--accent)]">Feed</Link>
          <Link href="/explore" className="hover:text-[var(--accent)]">Discover</Link>
          <Link href="/write" className="hover:text-[var(--accent)]">Write Article</Link>
          <Link href="/about" className="hover:text-[var(--accent)]">About</Link>
          <Link href="/dashboard" className="hover:text-[var(--accent)]">Studio</Link>
        </div>
      </div>

      <div
        className="mt-6 flex flex-col justify-between gap-2 border-t pt-4 text-[11px] sm:flex-row"
        style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}
      >
        <p>© {new Date().getFullYear()} Bahumukh — बहुमुख Literary Social.</p>
        <p>Next.js · Flutter · Supabase</p>
      </div>
    </footer>
  );
}
