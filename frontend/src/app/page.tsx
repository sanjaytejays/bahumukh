import React, { Suspense } from "react";
import { HomeFeed } from "@/components/HomeFeed";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-16">
          <div className="h-96 animate-pulse rounded-2xl" style={{ backgroundColor: "var(--surface-muted)" }} />
        </div>
      }
    >
      <HomeFeed />
    </Suspense>
  );
}
