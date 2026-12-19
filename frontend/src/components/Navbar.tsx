"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Bell,
  BookOpen,
  Compass,
  Home,
  LayoutDashboard,
  LogOut,
  Moon,
  PenSquare,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { useTheme } from "./ThemeProvider";
import { BrandMark } from "./BrandMark";
import { SearchModal } from "./SearchModal";
import { social } from "@/lib/social";
import { LANGUAGES } from "@/lib/languages";
import { getInitials } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const activeLang = searchParams.get("lang") || "";
  const activeTab = searchParams.get("tab") || "";

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    social.getUnreadCount().then(setUnreadCount).catch(() => {});
  }, [user, pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleLanguagePick = (code: string | null) => {
    const next = new URLSearchParams(pathname === "/" ? searchParams.toString() : "");
    if (!code) next.delete("lang");
    else next.set("lang", code);
    const qs = next.toString();
    router.push(qs ? `/?${qs}` : "/");
  };

  const handleSignOut = async () => {
    await signOut();
    router.push("/");
  };

  const displayName = profile?.display_name || user?.email?.split("@")[0] || "Sign in";
  const handleLabel = profile ? `/u/${profile.username}` : "Create account";
  const profileHref = user && profile ? `/u/${profile.username}` : "/login";

  const navItems = [
    {
      href: "/",
      label: "Feed",
      icon: Home,
      active: pathname === "/" && activeTab !== "articles",
    },
    {
      href: "/explore",
      label: "Discover",
      icon: Compass,
      active: pathname === "/explore",
    },
    {
      href: "/?tab=articles",
      label: "Articles",
      icon: BookOpen,
      active: (pathname === "/" && activeTab === "articles") || pathname.startsWith("/post/"),
    },
    {
      href: user ? "/notifications" : "/login",
      label: "Alerts",
      icon: Bell,
      active: pathname === "/notifications",
      badge: unreadCount,
    },
    {
      href: profileHref,
      label: "Profile",
      icon: UserIcon,
      active: pathname.startsWith("/u/") || pathname === "/login",
    },
  ];

  return (
    <>
      {/* ================================================================
          DESKTOP LEFT NAVIGATION RAIL (Stitch 240px Sticky Shell)
          ================================================================ */}
      <aside
        className="sticky top-0 hidden h-screen w-[240px] shrink-0 flex-col justify-between py-6 lg:flex"
        aria-label="Primary sidebar"
      >
        <div className="flex flex-col gap-6 overflow-y-auto pr-1">
          <div className="px-2">
            <BrandMark />
          </div>

          <nav aria-label="Primary" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className="spring-press flex items-center justify-between rounded-full px-4 py-2.5 text-[14px] font-semibold transition-colors"
                  style={{
                    backgroundColor: item.active ? "var(--accent-soft)" : "transparent",
                    color: item.active ? "var(--accent-ink)" : "var(--ink-secondary)",
                  }}
                >
                  <span className="flex items-center gap-3.5">
                    <Icon
                      className="h-5 w-5"
                      strokeWidth={item.active ? 2.4 : 1.9}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className="rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums"
                      style={{
                        backgroundColor: "var(--accent)",
                        color: "var(--accent-on)",
                      }}
                    >
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}

            {user && (
              <Link
                href="/dashboard"
                className="spring-press flex items-center gap-3.5 rounded-full px-4 py-2.5 text-[14px] font-semibold transition-colors"
                style={{
                  backgroundColor: pathname === "/dashboard" ? "var(--accent-soft)" : "transparent",
                  color: pathname === "/dashboard" ? "var(--accent-ink)" : "var(--ink-secondary)",
                }}
              >
                <LayoutDashboard className="h-5 w-5" strokeWidth={pathname === "/dashboard" ? 2.4 : 1.9} />
                <span>Studio</span>
              </Link>
            )}

            {profile?.role === "admin" && (
              <Link
                href="/admin"
                className="spring-press flex items-center gap-3.5 rounded-full px-4 py-2.5 text-[14px] font-semibold transition-colors"
                style={{
                  backgroundColor: pathname === "/admin" ? "var(--tertiary-soft)" : "transparent",
                  color: "var(--tertiary)",
                }}
              >
                <ShieldAlert className="h-5 w-5" />
                <span>Moderation</span>
              </Link>
            )}
          </nav>

          {/* Primary Stadium Pill CTA */}
          <Link
            href="/write"
            className="spring-press inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-[14px] font-semibold hover:opacity-90"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--accent-on)",
              boxShadow: "var(--ambient-shadow)",
            }}
          >
            <PenSquare className="h-4 w-4" />
            <span>Write Article</span>
          </Link>

          {/* Regional Reading Editions */}
          <div
            className="flex flex-col gap-2.5 border-t pt-4"
            style={{ borderColor: "var(--border)" }}
          >
            <span
              className="px-2 text-[12px] font-medium"
              style={{ color: "var(--ink-muted)" }}
            >
              Reading Editions
            </span>
            <div className="flex flex-wrap gap-1.5 px-1">
              <button
                type="button"
                onClick={() => handleLanguagePick(null)}
                className="spring-press rounded-full px-2.5 py-1 text-[12px] font-medium"
                style={{
                  backgroundColor: !activeLang ? "var(--accent-soft)" : "var(--surface-container)",
                  color: !activeLang ? "var(--accent-ink)" : "var(--ink-secondary)",
                }}
              >
                All
              </button>
              {LANGUAGES.filter((l) => l.code !== "en").map((lang) => {
                const selected = activeLang === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handleLanguagePick(selected ? null : lang.code)}
                    className="spring-press rounded-full px-2.5 py-1 text-[12px] font-medium"
                    style={{
                      backgroundColor: selected ? "var(--accent-soft)" : "var(--surface-container)",
                      color: selected ? "var(--accent-ink)" : "var(--ink-secondary)",
                    }}
                  >
                    {lang.native}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Profile + Theme Toggle Card */}
        <div
          className="flex flex-col gap-2 rounded-[16px] border p-2.5"
          style={{
            backgroundColor: "var(--surface-muted)",
            borderColor: "var(--border)",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <Link href={profileHref} className="flex min-w-0 items-center gap-2.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold"
                style={{
                  backgroundColor: "var(--accent-soft)",
                  color: "var(--accent-ink)",
                }}
              >
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  getInitials(displayName)
                )}
              </div>
              <div className="min-w-0">
                <p
                  className="truncate text-[12px] font-semibold"
                  style={{ color: "var(--ink)" }}
                >
                  {displayName}
                </p>
                <p
                  className="truncate font-mono text-[11px]"
                  style={{ color: "var(--ink-muted)" }}
                >
                  {handleLabel}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="spring-press flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--surface-high)]"
              style={{ color: "var(--ink-secondary)" }}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          {user && (
            <div
              className="flex items-center justify-between border-t pt-2 text-[11px]"
              style={{ borderColor: "var(--border)" }}
            >
              <Link
                href="/settings"
                className="inline-flex items-center gap-1 font-medium hover:underline"
                style={{ color: "var(--ink-muted)" }}
              >
                <Settings className="h-3 w-3" /> Settings
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 font-medium text-red-600 hover:underline"
              >
                <LogOut className="h-3 w-3" /> Sign out
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ================================================================
          MOBILE & TABLET TOP HEADER (Stitch Compact Sticky Bar)
          ================================================================ */}
      <header
        className="glass-surface sticky top-0 z-30 flex items-center justify-between border-b px-4 py-2.5 lg:hidden"
        style={{ borderColor: "var(--border)" }}
      >
        <BrandMark compact />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleLanguagePick(activeLang === "hi" ? null : "hi")}
            className="spring-press rounded-full px-2.5 py-1 text-[11px] font-semibold"
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent-ink)",
            }}
          >
            {activeLang ? activeLang.toUpperCase() : "EN / हिं"}
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search"
            className="spring-press flex h-9 w-9 items-center justify-center rounded-full"
            style={{ color: "var(--ink)" }}
          >
            <Search className="h-[18px] w-[18px]" />
          </button>

          <Link
            href={user ? "/notifications" : "/login"}
            aria-label="Notifications"
            className="spring-press relative flex h-9 w-9 items-center justify-center rounded-full"
            style={{ color: "var(--ink)" }}
          >
            <Bell className="h-[18px] w-[18px]" />
            {unreadCount > 0 && (
              <span
                className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full"
                style={{ backgroundColor: "var(--accent)" }}
              />
            )}
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="spring-press flex h-9 w-9 items-center justify-center rounded-full"
            style={{ color: "var(--ink-secondary)" }}
          >
            {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </header>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* ================================================================
          MOBILE FLOATING DEEP-TEAL BOTTOM DOCK (Stitch MobileSocialHomeFeed)
          ================================================================ */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-4 left-4 right-4 z-40 mx-auto grid max-w-sm grid-cols-5 items-center rounded-[24px] border px-2 py-1.5 lg:hidden"
        style={{
          backgroundColor: theme === "dark" ? "var(--surface-high)" : "var(--accent-container)",
          borderColor: theme === "dark" ? "var(--border)" : "rgba(143, 211, 208, 0.25)",
          boxShadow: "0 12px 32px -6px rgba(0, 68, 66, 0.35)",
        }}
      >
        {[
          { href: "/", icon: Home, label: "Feed", active: pathname === "/" && activeTab !== "articles" },
          { href: "/explore", icon: Compass, label: "Discover", active: pathname === "/explore" },
          { href: "/write", icon: PenSquare, label: "Article", active: pathname === "/write" },
          { href: user ? "/notifications" : "/login", icon: Bell, label: "Alerts", active: pathname === "/notifications", badge: unreadCount },
          { href: profileHref, icon: UserIcon, label: "Profile", active: pathname.startsWith("/u/") || pathname === "/login" },
        ].map((item) => {
          const Icon = item.icon;
          const isDark = theme === "dark";
          const fg = isDark
            ? item.active
              ? "var(--accent)"
              : "var(--ink)"
            : "#FFFFFF";
          const pillBg = item.active
            ? isDark
              ? "rgba(142, 211, 207, 0.16)"
              : "rgba(255, 255, 255, 0.18)"
            : "transparent";

          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className="spring-press relative flex flex-col items-center gap-0.5 rounded-[16px] py-1.5 transition-colors"
              style={{ backgroundColor: pillBg, color: fg }}
            >
              <Icon className="h-5 w-5" strokeWidth={item.active ? 2.4 : 1.9} />
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
              {item.badge && item.badge > 0 ? (
                <span
                  className="absolute right-3.5 top-1 h-2 w-2 rounded-full"
                  style={{ backgroundColor: "var(--mint)" }}
                />
              ) : null}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
