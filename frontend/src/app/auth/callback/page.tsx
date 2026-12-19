"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      router.replace("/login");
      return;
    }

    supabase.auth.getSession().then(() => {
      router.replace("/dashboard");
    });
  }, [router]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm" style={{ color: "var(--ink-muted)" }}>
      <Loader2 className="h-4 w-4 animate-spin" />
      Completing sign in...
    </div>
  );
}
