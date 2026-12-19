import React from "react";
import { ArrowUpRight, Sparkles } from "lucide-react";

interface SponsorCardProps {
  name?: string | null;
  description?: string | null;
  url?: string | null;
  imageUrl?: string | null;
  ctaLabel?: string | null;
}

export function SponsorCard({
  name,
  description,
  url,
  imageUrl,
  ctaLabel = "Learn more",
}: SponsorCardProps) {
  if (!name && !description && !imageUrl) return null;

  return (
    <aside
      className="overflow-hidden rounded-2xl border p-5"
      style={{
        backgroundColor: "var(--surface-muted)",
        borderColor: "var(--border-strong)",
      }}
    >
      <div className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: "var(--accent)" }}>
        <Sparkles className="h-3.5 w-3.5" />
        <span>Sponsored by {name || "Partner"}</span>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {imageUrl && (
          <img
            src={imageUrl}
            alt={name || "Sponsor"}
            className="h-24 w-full shrink-0 rounded-xl border object-cover sm:w-36"
            style={{ borderColor: "var(--border)" }}
          />
        )}
        <div className="min-w-0 flex-1">
          {name && (
            <h4 className="font-editorial text-xl font-medium" style={{ color: "var(--ink)" }}>
              {name}
            </h4>
          )}
          {description && (
            <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              {description}
            </p>
          )}
          {url && (
            <a
              href={url}
              target="_blank"
              rel="sponsored noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: "var(--accent)" }}
            >
              {ctaLabel || "Learn more"}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </aside>
  );
}
