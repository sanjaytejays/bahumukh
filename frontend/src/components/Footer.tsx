import React from "react";
import Link from "next/link";

export function Footer() {
  return (
    <footer
      className="mt-20 border-t"
      style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
    >
      <div className="mx-auto max-w-[1360px] px-4 py-12 sm:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span
                className="flex h-7 w-7 items-center justify-center rounded-[6px] font-editorial text-base font-bold"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
              >
                B
              </span>
              <span className="font-editorial text-xl font-bold" style={{ color: "var(--ink)" }}>
                Bahumukh
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed" style={{ color: "var(--ink-muted)" }}>
              A calm, multifaceted journal for essays, engineering deep dives, design craft, and curious
              stories — powered by Next.js, FastAPI, and Supabase.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink)" }}>
              Explore
            </h3>
            <ul className="mt-3 space-y-2 text-sm" style={{ color: "var(--ink-muted)" }}>
              <li>
                <Link href="/" className="hover:text-[var(--ink)]">
                  All Stories
                </Link>
              </li>
              <li>
                <Link href="/?category=technology" className="hover:text-[var(--ink)]">
                  Technology
                </Link>
              </li>
              <li>
                <Link href="/?category=design" className="hover:text-[var(--ink)]">
                  Design
                </Link>
              </li>
              <li>
                <Link href="/?category=essays" className="hover:text-[var(--ink)]">
                  Essays
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink)" }}>
              Publish
            </h3>
            <ul className="mt-3 space-y-2 text-sm" style={{ color: "var(--ink-muted)" }}>
              <li>
                <Link href="/write" className="hover:text-[var(--ink)]">
                  Write a Story
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-[var(--ink)]">
                  Author Studio
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[var(--ink)]">
                  About Bahumukh
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-[var(--ink)]">
                  Sign In
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div
          className="mt-10 flex flex-col items-center justify-between gap-3 border-t pt-6 text-xs sm:flex-row"
          style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}
        >
          <p>© {new Date().getFullYear()} Bahumukh. Crafted for thoughtful reading.</p>
          <p>Next.js · FastAPI · Supabase</p>
        </div>
      </div>
    </footer>
  );
}
