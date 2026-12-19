import React from "react";
import { ArrowRight } from "lucide-react";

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
  ctaLabel = "Visit sponsor",
}: SponsorCardProps) {
  if (!name && !description && !imageUrl) return null;

  return (
    <aside
      aria-label="Sponsor"
      className="flex flex-col gap-3 rounded-[16px] border p-4"
      style={{
        backgroundColor: "var(--surface-muted)",
        borderColor: "var(--border)",
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
          style={{
            backgroundColor: "var(--tertiary-soft)",
            color: "var(--tertiary-ink)",
          }}
        >
          Sponsored Note
        </span>
        <span className="font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
          Transparent
        </span>
      </div>

      {imageUrl && (
        <img
          src={imageUrl}
          alt={name || "Sponsor"}
          className="h-32 w-full rounded-[12px] border object-cover"
          style={{ borderColor: "var(--border)" }}
        />
      )}

      {name && (
        <h3 className="font-editorial text-[17px] font-semibold leading-snug" style={{ color: "var(--ink)" }}>
          {name}
        </h3>
      )}

      {description && (
        <p className="text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
          {description}
        </p>
      )}

      {url && (
        <a
          href={url}
          target="_blank"
          rel="sponsored noopener noreferrer"
          className="inline-flex items-center gap-1 text-[13px] font-semibold hover:underline"
          style={{ color: "var(--accent)" }}
        >
          <span>{ctaLabel || "Visit sponsor"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </a>
      )}
    </aside>
  );
}
