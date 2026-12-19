"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase Auth is not configured yet. Add your project keys to frontend/.env.local.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        router.push("/dashboard");
      } else {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              display_name: displayName.trim() || email.split("@")[0],
            },
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          router.push("/dashboard");
        } else {
          setInfo("Check your inbox to confirm your email address, then sign in.");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-16">
      <div className="text-center">
        <span
          className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-[10px] font-editorial text-2xl font-bold"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
        >
          B
        </span>
        <h1 className="font-editorial mt-4 text-4xl font-medium" style={{ color: "var(--ink)" }}>
          {mode === "signin" ? "Welcome back" : "Join Bahumukh"}
        </h1>
        <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
          {mode === "signin"
            ? "Sign in to write, bookmark, and join conversations."
            : "Create your writer profile in seconds."}
        </p>
      </div>

      {!isSupabaseConfigured && (
        <div
          className="mt-6 flex items-start gap-2.5 rounded-2xl border p-4 text-xs leading-relaxed"
          style={{
            backgroundColor: "var(--accent-soft)",
            borderColor: "var(--border)",
            color: "var(--accent-ink)",
          }}
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>Setup required:</strong> Add{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
            <code className="font-mono">frontend/.env.local</code> for project{" "}
            <code className="font-mono">enjlyuugobkigawrrbgf</code>, then restart the dev server.
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-7 space-y-4 rounded-2xl border p-6 sm:p-7"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="grid grid-cols-2 gap-1 rounded-xl p-1" style={{ backgroundColor: "var(--surface-muted)" }}>
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
            }}
            className="rounded-lg py-1.5 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: mode === "signin" ? "var(--surface)" : "transparent",
              color: mode === "signin" ? "var(--ink)" : "var(--ink-muted)",
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className="rounded-lg py-1.5 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: mode === "signup" ? "var(--surface)" : "transparent",
              color: mode === "signup" ? "var(--ink)" : "var(--ink-muted)",
            }}
          >
            Create account
          </button>
        </div>

        {mode === "signup" && (
          <div>
            <label className="text-xs font-semibold" style={{ color: "var(--ink-secondary)" }}>
              Display name
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Aarav Sharma"
              className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
              style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
            />
          </div>
        )}

        <div>
          <label className="text-xs font-semibold" style={{ color: "var(--ink-secondary)" }}>
            Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
            style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
          />
        </div>

        <div>
          <label className="text-xs font-semibold" style={{ color: "var(--ink-secondary)" }}>
            Password
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
            style={{ backgroundColor: "var(--bg)", borderColor: "var(--border)", color: "var(--ink)" }}
          />
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}
        {info && (
          <p className="flex items-start gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{info}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || !isSupabaseConfigured}
          className="flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-50"
          style={{ backgroundColor: "var(--accent)" }}
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === "signin" ? "Sign in" : "Create account"}
        </button>
      </form>
    </div>
  );
}
