"use client";

import React, { useEffect, useState } from "react";
import { UserCheck, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { social } from "@/lib/social";
import { useAuth } from "./AuthProvider";

interface FollowButtonProps {
  targetProfileId: string;
  initialFollowing?: boolean;
  onChange?: (following: boolean) => void;
  compact?: boolean;
}

export function FollowButton({
  targetProfileId,
  initialFollowing = false,
  onChange,
  compact = false,
}: FollowButtonProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFollowing(initialFollowing);
  }, [initialFollowing]);

  if (user?.id === targetProfileId) return null;

  const handleClick = async () => {
    if (!user) {
      router.push("/login");
      return;
    }
    setBusy(true);
    try {
      const next = await social.toggleFollow(targetProfileId);
      setFollowing(next);
      onChange?.(next);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleClick}
      className={`inline-flex items-center gap-1.5 rounded-[6px] font-medium transition-colors disabled:opacity-50 ${
        compact ? "px-3 py-1 text-xs" : "px-4 py-2 text-sm"
      }`}
      style={{
        backgroundColor: following ? "var(--surface-muted)" : "var(--teal)",
        color: following ? "var(--ink)" : "var(--teal-on)",
        border: following ? "1px solid var(--border-strong)" : "1px solid transparent",
      }}
    >
      {following ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
      {following ? "Following" : "Follow"}
    </button>
  );
}
