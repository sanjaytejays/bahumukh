"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PenLine,
  Search,
  Settings,
  Sun,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { useTheme } from "./ThemeProvider";
import { SearchModal } from "./SearchModal";
import { social } from "@/lib/social";
import { getInitials } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  const handleSignOut = async () => {
    await signOut();
    router.push("/");
  };

  const displayName = profile?.display_name || user?.email?.split("@")[0] || "Writer";

  return (
    <>
      <header
        className="glass-surface sticky top-0 z-40 border-b transition-colors"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-8">
            <Link href="/" className="spring-press group flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-[10px] font-editorial text-lg font-bold transition-transform group-hover:rotate-3"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
              >
                B
              </span>
              <span className="font-editorial text-2xl font-bold tracking-tight" style={{ color: "var(--ink)" }}>
                Bahumukh
              </span>
            </Link>

            <nav className="hidden items-center gap-6 md:flex">
              <Link
                href="/"
                className="text-sm font-medium transition-colors"
                style={{ color: pathname === "/" ? "var(--ink)" : "var(--ink-muted)" }}
              >
                Feed
              </Link>
              <Link
                href="/?tab=articles"
                className="text-sm font-medium transition-colors"
                style={{ color: "var(--ink-muted)" }}
              >
                Articles
              </Link>
              <Link
                href="/explore"
                className="text-sm font-medium transition-colors"
                style={{ color: pathname === "/explore" ? "var(--ink)" : "var(--ink-muted)" }}
              >
                Discover
              </Link>
              {user && (
                <Link
                  href="/dashboard"
                  className="text-sm font-medium transition-colors"
                  style={{ color: pathname === "/dashboard" ? "var(--ink)" : "var(--ink-muted)" }}
                >
                  Studio
                </Link>
              )}
            </nav>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors hover:border-[var(--border-strong)]"
              style={{
                backgroundColor: "var(--surface)",
                borderColor: "var(--border)",
                color: "var(--ink-muted)",
              }}
              aria-label="Search stories"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd
                className="hidden rounded border px-1.5 py-0.5 font-mono text-[10px] sm:inline"
                style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}
              >
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:border-[var(--border-strong)]"
              style={{
                backgroundColor: "var(--surface)",
                borderColor: "var(--border)",
                color: "var(--ink-secondary)",
              }}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user && (
              <Link
                href="/notifications"
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:border-[var(--border-strong)]"
                style={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border)",
                  color: "var(--ink-secondary)",
                }}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Link>
            )}

            <Link
              href="/write"
              className="hidden items-center gap-1.5 rounded-[6px] px-4 py-2 text-sm font-medium transition-colors hover:opacity-90 sm:inline-flex"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
            >
              <PenLine className="h-3.5 w-3.5" />
              Article
            </Link>

            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border text-xs font-semibold transition-transform hover:scale-105"
                  style={{
                    borderColor: "var(--border-strong)",
                    backgroundColor: "var(--surface-muted)",
                    color: "var(--ink)",
                  }}
                  aria-label="Open account menu"
                >
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt={displayName} className="h-full w-full object-cover" />
                  ) : (
                    getInitials(displayName)
                  )}
                </button>

                {menuOpen && (
                  <div
                    className="absolute right-0 mt-2 w-56 rounded-xl border p-1.5 shadow-lg"
                    style={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                  >
                    <div className="border-b px-3 py-2" style={{ borderColor: "var(--border)" }}>
                      <p className="truncate text-sm font-semibold" style={{ color: "var(--ink)" }}>
                        {displayName}
                      </p>
                      <p className="truncate text-xs" style={{ color: "var(--ink-muted)" }}>
                        {profile ? `@${profile.username}` : user.email}
                      </p>
                    </div>
                    <div className="py-1">
                      <Link
                        href="/dashboard"
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-[var(--surface-muted)]"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        <LayoutDashboard className="h-4 w-4" />
                        Author Studio
                      </Link>
                      {profile && (
                        <Link
                          href={`/u/${profile.username}`}
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-[var(--surface-muted)]"
                          style={{ color: "var(--ink-secondary)" }}
                        >
                          <UserIcon className="h-4 w-4" />
                          Public Profile
                        </Link>
                      )}
                      {profile?.role === "admin" && (
                        <Link
                          href="/admin"
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-[var(--surface-muted)]"
                          style={{ color: "var(--accent)" }}
                        >
                          <Settings className="h-4 w-4" />
                          Moderation Admin
                        </Link>
                      )}
                      <Link
                        href="/settings"
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-[var(--surface-muted)]"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        <Settings className="h-4 w-4" />
                        Settings
                      </Link>
                    </div>
                    <div className="border-t pt-1" style={{ borderColor: "var(--border)" }}>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-red-600 transition-colors hover:bg-red-500/10"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="hidden rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors hover:bg-[var(--surface-muted)] sm:inline-flex"
                style={{
                  borderColor: "var(--border-strong)",
                  color: "var(--ink)",
                }}
              >
                Sign in
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-full border md:hidden"
              style={{
                borderColor: "var(--border)",
                color: "var(--ink)",
              }}
              aria-label="Toggle mobile menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="border-t px-4 py-3 md:hidden" style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}>
            <div className="flex flex-col gap-1">
              <Link
                href="/"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-[var(--surface-muted)]"
                style={{ color: "var(--ink)" }}
              >
                <BookOpen className="h-4 w-4" /> Feed &amp; Articles
              </Link>
              <Link
                href="/explore"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-[var(--surface-muted)]"
                style={{ color: "var(--ink-secondary)" }}
              >
                <Users className="h-4 w-4" /> Discover People
              </Link>
              {user && (
                <Link
                  href="/notifications"
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-[var(--surface-muted)]"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  <Bell className="h-4 w-4" /> Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
                </Link>
              )}
              <Link
                href="/write"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-[var(--surface-muted)]"
                style={{ color: "var(--accent)" }}
              >
                <PenLine className="h-4 w-4" /> Write Article
              </Link>
              <Link
                href="/about"
                className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-[var(--surface-muted)]"
                style={{ color: "var(--ink-secondary)" }}
              >
                About
              </Link>
              {user ? (
                <>
                  <Link
                    href="/dashboard"
                    className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-[var(--surface-muted)]"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    Author Studio
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-500/10"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <Link
                  href="/login"
                  className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-[var(--surface-muted)]"
                  style={{ color: "var(--ink)" }}
                >
                  Sign in / Create account
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Floating Responsive Mobile Dock */}
      <nav
        aria-label="Mobile quick navigation"
        className="glass-surface fixed bottom-3 left-1/2 z-40 flex h-16 w-[calc(100%-24px)] max-w-md -translate-x-1/2 items-center justify-around rounded-[24px] border px-2 md:hidden"
        style={{ borderColor: "var(--border)", boxShadow: "var(--ambient-shadow)" }}
      >
        {[
          { href: "/", icon: BookOpen, label: "Feed" },
          { href: "/explore", icon: Users, label: "Discover" },
          { href: "/write", icon: PenLine, label: "Article", primary: true },
          { href: "/notifications", icon: Bell, label: "Alerts", badge: unreadCount },
          { href: user && profile ? `/u/${profile.username}` : "/login", icon: UserIcon, label: user ? "Profile" : "Sign in" },
        ].map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="spring-press relative flex flex-col items-center gap-0.5 px-3 py-1.5"
              style={{ color: item.primary ? "var(--accent-on)" : active ? "var(--accent)" : "var(--ink-muted)" }}
            >
              {item.primary ? (
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-full"
                  style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
                >
                  <Icon className="h-4 w-4" />
                </span>
              ) : (
                <>
                  <Icon className="h-5 w-5" />
                  <span className="text-[10px] font-semibold">{item.label}</span>
                  {item.badge ? (
                    <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-red-600" />
                  ) : null}
                </>
              )}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
