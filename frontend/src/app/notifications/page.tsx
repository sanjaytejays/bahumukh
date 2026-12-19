"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Heart, MessageCircle, Repeat2, UserPlus } from "lucide-react";
import { social } from "@/lib/social";
import type { NotificationItem } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { formatRelativeDate } from "@/lib/utils";

function iconFor(type: NotificationItem["type"]) {
  switch (type) {
    case "follow":
      return UserPlus;
    case "like_article":
    case "like_thought":
      return Heart;
    case "repost_thought":
      return Repeat2;
    default:
      return MessageCircle;
  }
}

export default function NotificationsPage() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const list = await social.listNotifications();
      setItems(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    void load();
  }, [user, authLoading]);

  const handleMarkAll = async () => {
    await social.markAllNotificationsRead();
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <Bell className="mx-auto h-10 w-10" style={{ color: "var(--accent)" }} />
        <h1 className="font-editorial mt-3 text-4xl font-bold" style={{ color: "var(--ink)" }}>
          Notifications
        </h1>
        <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
          Sign in to see new followers, likes, replies, and reposts.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-[6px] px-6 py-2.5 text-sm font-semibold"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--teal)" }}>
            Activity
          </p>
          <h1 className="font-editorial mt-1 text-4xl font-bold" style={{ color: "var(--ink)" }}>
            Notifications
          </h1>
        </div>
        {items.some((i) => !i.is_read) && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-1.5 rounded-[6px] border px-3.5 py-2 text-xs font-medium hover:bg-[var(--surface-muted)]"
            style={{ borderColor: "var(--border-strong)", color: "var(--ink)" }}
          >
            <CheckCheck className="h-3.5 w-3.5" /> Mark all read
          </button>
        )}
      </div>

      <div className="mt-8">
        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-[10px]" style={{ backgroundColor: "var(--surface-muted)" }} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div
            className="rounded-[10px] border p-14 text-center text-sm"
            style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", color: "var(--ink-muted)" }}
          >
            You&apos;re all caught up — no notifications yet.
          </div>
        ) : (
          <div className="divide-y rounded-[10px] border" style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}>
            {items.map((item) => {
              const Icon = iconFor(item.type);
              return (
                <div
                  key={item.id}
                  className="flex items-start gap-3.5 p-4"
                  style={{
                    backgroundColor: item.is_read ? "transparent" : "color-mix(in srgb, var(--teal-soft) 45%, transparent)",
                  }}
                >
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-ink)" }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm" style={{ color: "var(--ink)" }}>
                      {item.message}
                    </p>
                    <p className="mt-0.5 text-xs" style={{ color: "var(--ink-muted)" }}>
                      {formatRelativeDate(item.created_at)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
