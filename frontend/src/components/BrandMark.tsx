import React from "react";
import Link from "next/link";

interface BrandMarkProps {
  compact?: boolean;
  href?: string;
}

export function BrandMark({ compact = false, href = "/" }: BrandMarkProps) {
  return (
    <Link
      href={href}
      className="spring-press group inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
    >
      <span
        className={`flex shrink-0 items-center justify-center rounded-full transition-transform group-hover:rotate-6 ${
          compact ? "h-8 w-8" : "h-9 w-9"
        }`}
        style={{ backgroundColor: "var(--accent-container)", color: "#8FD3D0" }}
      >
        <svg
          width={compact ? 17 : 20}
          height={compact ? 17 : 20}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 2L15.5 8.5L22 12L15.5 15.5L12 22L8.5 15.5L2 12L8.5 8.5L12 2Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="2.5" fill="currentColor" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className="font-editorial text-[20px] font-bold tracking-tight"
          style={{ color: "var(--ink)" }}
        >
          Bahumukh
        </span>
        {!compact && (
          <span
            className="mt-0.5 text-[11px] font-medium"
            style={{ color: "var(--ink-muted)" }}
          >
            बहुमुख · Literary Social
          </span>
        )}
      </span>
    </Link>
  );
}
