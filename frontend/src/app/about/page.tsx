import Link from "next/link";
import { Database, Layers, Smartphone } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--teal)" }}>
        About Bahumukh
      </p>
      <h1
        className="font-editorial mt-3 text-4xl font-bold leading-tight sm:text-5xl"
        style={{ color: "var(--ink)" }}
      >
        <em>Bahumukh</em> means &ldquo;many-faced&rdquo; — a quiet home for multifaceted ideas.
      </h1>

      <div className="prose-editorial mt-8">
        <p>
          Great writing rarely stays inside a single lane. Write in English, Hindi, Kannada, Tamil,
          Marathi, or Bengali. Share startup post-mortems, personal finance lessons, UPSC strategies,
          indie fiction, or candid workplace stories — publicly or under a pseudonym.
        </p>
        <p>
          Every surface runs directly on Supabase with Row Level Security, serving both the Next.js
          web publication and the companion Flutter mobile app with zero middleware servers in between.
        </p>
      </div>

      <div className="mt-12 grid gap-5 sm:grid-cols-3">
        {[
          {
            icon: Layers,
            title: "Next.js Web App",
            desc: "App Router, TypeScript, Tailwind CSS v4, Stitch Tactile Folio theme, and Tiptap rich-text studio.",
          },
          {
            icon: Smartphone,
            title: "Flutter Mobile App",
            desc: "Companion iOS & Android reader, audio companion player, and writer app sharing the same Supabase backend.",
          },
          {
            icon: Database,
            title: "Supabase Backend",
            desc: "PostgreSQL with strict Row Level Security, Auth, Storage (blog-media & blog-audio), and RPC functions.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-[10px] border p-6"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div
                className="inline-flex h-10 w-10 items-center justify-center rounded-[6px]"
                style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
              >
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="font-editorial mt-4 text-xl font-bold" style={{ color: "var(--ink)" }}>
                {item.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--ink-muted)" }}>
                {item.desc}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link
          href="/"
          className="rounded-[6px] px-6 py-2.5 text-sm font-medium"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
        >
          Browse stories
        </Link>
        <Link
          href="/write"
          className="rounded-[6px] border px-6 py-2.5 text-sm font-medium hover:bg-[var(--surface-muted)]"
          style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
        >
          Write a story
        </Link>
      </div>
    </div>
  );
}
