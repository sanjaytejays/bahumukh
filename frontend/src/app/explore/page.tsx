"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import { social } from "@/lib/social";
import type { AuthorSummary } from "@/lib/types";
import { FollowButton } from "@/components/FollowButton";
import { getInitials } from "@/lib/utils";

export default function ExplorePage() {
  const [people, setPeople] = useState<Array<AuthorSummary & { is_following: boolean }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    social
      .listPeople(30)
      .then(setPeople)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-2">
        <Users className="h-5 w-5" style={{ color: "var(--teal)" }} />
        <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--teal)" }}>
          Community
        </p>
      </div>
      <h1 className="font-editorial mt-1 text-4xl font-bold" style={{ color: "var(--ink)" }}>
        Discover People
      </h1>
      <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
        Follow writers, thinkers, and regional voices to personalize your Following feed.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {loading ? (
          [0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-[10px]" style={{ backgroundColor: "var(--surface-muted)" }} />
          ))
        ) : people.length === 0 ? (
          <div className="col-span-full rounded-[10px] border p-12 text-center text-sm" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", color: "var(--ink-muted)" }}>
            No other members yet — invite a friend to join Bahumukh!
          </div>
        ) : (
          people.map((person) => (
            <div
              key={person.id}
              className="flex items-start justify-between gap-4 rounded-[10px] border p-5"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              <Link href={`/u/${person.username}`} className="flex min-w-0 items-start gap-3">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-bold"
                  style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
                >
                  {person.avatar_url ? (
                    <img src={person.avatar_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    getInitials(person.display_name)
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold hover:underline" style={{ color: "var(--ink)" }}>
                    {person.display_name}
                  </p>
                  <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                    @{person.username}
                  </p>
                  {person.bio && (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                      {person.bio}
                    </p>
                  )}
                </div>
              </Link>
              <FollowButton targetProfileId={person.id} initialFollowing={person.is_following} compact />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
