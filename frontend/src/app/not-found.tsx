import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="font-editorial text-7xl font-medium opacity-30" style={{ color: "var(--accent)" }}>
        404
      </p>
      <h1 className="font-editorial mt-3 text-3xl font-medium" style={{ color: "var(--ink)" }}>
        This page wandered off
      </h1>
      <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
        The story or author you are looking for does not exist or may have been moved.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-full px-5 py-2.5 text-sm font-medium text-white"
        style={{ backgroundColor: "var(--accent)" }}
      >
        Back to stories
      </Link>
    </div>
  );
}
