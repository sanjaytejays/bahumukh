import Link from "next/link";
import { Database, Layers, Server } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--accent)" }}>
        About Bahumukh
      </p>
      <h1
        className="font-editorial mt-3 text-4xl font-medium leading-tight sm:text-5xl"
        style={{ color: "var(--ink)" }}
      >
        <em>Bahumukh</em> means &ldquo;many-faced&rdquo; — a quiet home for multifaceted ideas.
      </h1>

      <div className="prose-editorial mt-8">
        <p>
          Great writing rarely stays inside a single lane. A software engineer notices a detail about
          typography; a designer learns something from urban architecture; an essayist borrows clarity
          from systems thinking. Bahumukh was built as a calm digital magazine where technical depth
          and human warmth live comfortably side by side.
        </p>
        <p>
          Every surface prioritizes readability: optical serif proportions, warm paper tones with a
          matching dark mode, distraction-free Markdown authoring, and crisp full-text discovery.
        </p>
      </div>

      <div className="mt-12 grid gap-5 sm:grid-cols-3">
        {[
          {
            icon: Layers,
            title: "Next.js Frontend",
            desc: "App Router, TypeScript, Tailwind CSS v4, responsive editorial layout, and live Markdown studio.",
          },
          {
            icon: Server,
            title: "FastAPI Backend",
            desc: "Typed Python REST API with Pydantic v2 validation, Supabase JWT verification, pagination, and OpenAPI docs.",
          },
          {
            icon: Database,
            title: "Supabase Backend",
            desc: "PostgreSQL with Row Level Security, Auth, full-text tsvector indexing, triggers, and Storage media buckets.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-2xl border p-6"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
              >
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="font-editorial mt-4 text-xl font-medium" style={{ color: "var(--ink)" }}>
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
