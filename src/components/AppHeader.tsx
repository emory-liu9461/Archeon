"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  Briefcase,
  Compass,
  CreditCard,
  LogIn,
  LogOut,
  Plus,
  UserPlus,
  Users,
} from "lucide-react";
import { useAuth } from "./AuthProvider";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Owner Portfolio",
    icon: Building2,
    match: (p: string) =>
      p === "/" ||
      p.startsWith("/guarantors") ||
      (p.startsWith("/projects") && p !== "/projects/new"),
  },
  {
    href: "/consultants",
    label: "Consultants",
    icon: Users,
    match: (p: string) => p.startsWith("/consultants"),
  },
  {
    href: "/marketplace",
    label: "Marketplace",
    icon: Compass,
    match: (p: string) => p.startsWith("/marketplace"),
  },
  {
    href: "/provider",
    label: "Provider Portal",
    icon: Briefcase,
    match: (p: string) => p.startsWith("/provider"),
  },
  {
    href: "/billing",
    label: "Billing",
    icon: CreditCard,
    match: (p: string) => p.startsWith("/billing"),
  },
];

export function AppHeader() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-[#f7f5f0]/92 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand mark */}
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-8 h-8 rounded-md bg-pine text-white flex items-center justify-center shadow-xs group-hover:bg-pine-hover transition-colors">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2.5 13.5L8 2.5L13.5 13.5H11.1L8 7.1L4.9 13.5H2.5Z"
                fill="currentColor"
              />
              <rect x="6.5" y="10.8" width="3" height="2.7" fill="currentColor" fillOpacity="0.65" />
            </svg>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-[15px] font-semibold tracking-[0.14em] uppercase text-ink">
              Archeon
            </span>
            <span className="hidden xl:inline-block text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-subtle text-ink-secondary border border-hairline">
              Canada
            </span>
          </div>
        </Link>

        {/* Primary navigation */}
        <nav aria-label="Primary" className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  active
                    ? "bg-surface text-ink shadow-xs border border-hairline"
                    : "text-ink-secondary hover:text-ink hover:bg-subtle/70"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right actions + Auth */}
        <div className="flex items-center gap-2 shrink-0">
          {(!user || user.role === "PROJECT_OWNER") && (
            <Link
              href="/projects/new"
              id="nav-new-project-btn"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Property</span>
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-hairline">
              <Link
                href={
                  user.role === "SERVICE_PROVIDER" && user.providerId
                    ? `/provider?id=${user.providerId}`
                    : "/"
                }
                id="nav-user-pill"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-surface border border-hairline hover:border-border-strong transition-colors"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    user.role === "SERVICE_PROVIDER" ? "bg-brass" : "bg-pine"
                  }`}
                />
                <div className="text-left leading-tight hidden sm:block">
                  <p className="text-xs font-semibold text-ink max-w-[140px] truncate">
                    {user.name}
                  </p>
                  <p className="text-[10px] text-ink-muted max-w-[140px] truncate">
                    {user.role === "SERVICE_PROVIDER"
                      ? user.providerCategory === "PROPERTY_MANAGER"
                        ? "Property Manager"
                        : user.providerCategory === "PROJECT_MANAGER"
                          ? "Development Manager"
                          : "Provider"
                      : "Owner"}{" "}
                    · {user.organizationName}
                  </p>
                </div>
              </Link>
              <button
                type="button"
                id="nav-logout-btn"
                onClick={logout}
                title="Log out"
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-md text-xs font-medium text-ink-secondary hover:text-ink hover:bg-subtle transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Log Out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 pl-2 border-l border-hairline">
              <Link
                href="/login"
                id="nav-login-btn"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium text-ink hover:bg-subtle transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Log In</span>
              </Link>
              <Link
                href="/signup"
                id="nav-signup-btn"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-surface text-ink border border-hairline hover:border-pine transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5 text-pine" />
                <span>Sign Up</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
