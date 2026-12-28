"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  Briefcase,
  ChevronDown,
  Compass,
  CreditCard,
  LogIn,
  LogOut,
  Plus,
  Settings,
  Shield,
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
      p.startsWith("/billing") ||
      p.startsWith("/company") ||
      p.startsWith("/settings") ||
      (p.startsWith("/projects") && p !== "/projects/new"),
  },
  {
    href: "/guarantors",
    label: "Guarantor Profile",
    icon: Shield,
    match: (p: string) => p.startsWith("/guarantors"),
  },
  {
    href: "/consultants",
    label: "Consultants & Marketplace",
    icon: Compass,
    match: (p: string) => p.startsWith("/consultants") || p.startsWith("/marketplace"),
  },
  {
    href: "/provider",
    label: "Provider Portal",
    icon: Briefcase,
    match: (p: string) => p.startsWith("/provider"),
  },
];

export function AppHeader() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const roleLabel =
    user?.role === "SERVICE_PROVIDER"
      ? user.providerCategory === "PROPERTY_MANAGER"
        ? "Property Manager"
        : user.providerCategory === "PROJECT_MANAGER"
          ? "Development Manager"
          : "Service Provider"
      : "Project Owner";

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-[#f7f5f0]/92 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 flex-nowrap">
        {/* Brand mark */}
        <Link href="/" className="flex items-center gap-2 group shrink-0 whitespace-nowrap">
          <div className="w-8 h-8 rounded-md bg-pine text-white flex items-center justify-center shadow-xs group-hover:bg-pine-hover transition-colors shrink-0">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2.5 13.5L8 2.5L13.5 13.5H11.1L8 7.1L4.9 13.5H2.5Z"
                fill="currentColor"
              />
              <rect x="6.5" y="10.8" width="3" height="2.7" fill="currentColor" fillOpacity="0.65" />
            </svg>
          </div>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-[15px] font-semibold tracking-[0.14em] uppercase text-ink">
              Archeon
            </span>
            <span className="hidden 2xl:inline-block text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-subtle text-ink-secondary border border-hairline">
              Canada
            </span>
          </div>
        </Link>

        {/* Primary navigation — strictly single row */}
        <nav aria-label="Primary" className="flex items-center gap-1 flex-nowrap min-w-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? "bg-surface text-ink shadow-xs border border-hairline"
                    : "text-ink-secondary hover:text-ink hover:bg-subtle/70"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right actions + Auth */}
        <div className="flex items-center gap-2 shrink-0 flex-nowrap">
          {(!user || user.role === "PROJECT_OWNER") && (
            <Link
              href="/projects/new"
              id="nav-new-project-btn"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover transition-colors shadow-xs whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Add Property</span>
            </Link>
          )}

          {user ? (
            <div ref={menuRef} className="relative flex items-center gap-2 pl-2 border-l border-hairline">
              <button
                type="button"
                id="nav-user-pill"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-surface border transition-colors ${
                  menuOpen ? "border-pine shadow-xs" : "border-hairline hover:border-border-strong"
                }`}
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
                    {roleLabel} · {user.organizationName}
                  </p>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-ink-muted transition-transform ${
                    menuOpen ? "rotate-180 text-pine" : ""
                  }`}
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="User settings"
                  className="absolute right-0 top-full mt-2 w-64 rounded-xl bg-surface border border-hairline shadow-lg py-1.5 z-50"
                >
                  <div className="px-3.5 py-2.5 border-b border-hairline">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-pine font-semibold">
                      <Settings className="w-3 h-3" />
                      User Settings
                    </div>
                    <p className="text-xs font-semibold text-ink mt-1 truncate">{user.name}</p>
                    <p className="text-[11px] text-ink-muted truncate">
                      {roleLabel} · {user.organizationName}
                    </p>
                  </div>

                  <div className="py-1">
                    <Link
                      href="/settings"
                      id="nav-user-settings-link"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3.5 py-2 text-xs transition-colors ${
                        pathname === "/settings"
                          ? "bg-pine-soft/70 text-pine font-semibold"
                          : "text-ink hover:bg-canvas"
                      }`}
                    >
                      <Settings className="w-4 h-4 text-pine shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium leading-tight">User Settings &amp; My Profile</p>
                        <p className="text-[10px] text-ink-muted">
                          Edit your name, title, password &amp; access
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/settings?tab=company"
                      id="nav-company-settings-link"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3.5 py-2 text-xs transition-colors ${
                        pathname.startsWith("/company")
                          ? "bg-pine-soft/70 text-pine font-semibold"
                          : "text-ink hover:bg-canvas"
                      }`}
                    >
                      <Users className="w-4 h-4 text-pine shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium leading-tight">
                          {!user.company || user.company.permissions.canManageCompany
                            ? "Company Profile & Team"
                            : "Company & My Permissions"}
                        </p>
                        <p className="text-[10px] text-ink-muted">
                          {!user.company || user.company.permissions.canManageCompany
                            ? "Manage company profile, logins & permissions"
                            : "View company details & your role access"}
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/settings?tab=billing"
                      id="nav-billing-settings-link"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3.5 py-2 text-xs transition-colors ${
                        pathname.startsWith("/billing")
                          ? "bg-pine-soft/70 text-pine font-semibold"
                          : "text-ink hover:bg-canvas"
                      }`}
                    >
                      <CreditCard className="w-4 h-4 text-pine shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium leading-tight">Billing &amp; Subscription</p>
                        <p className="text-[10px] text-ink-muted">
                          Owner plans, intro fees &amp; agreements
                        </p>
                      </div>
                    </Link>

                    <Link
                      href={
                        user.role === "SERVICE_PROVIDER" && user.providerId
                          ? `/provider?id=${user.providerId}`
                          : "/"
                      }
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-ink hover:bg-canvas transition-colors"
                    >
                      {user.role === "SERVICE_PROVIDER" ? (
                        <Briefcase className="w-4 h-4 text-brass shrink-0" />
                      ) : (
                        <Building2 className="w-4 h-4 text-pine shrink-0" />
                      )}
                      <span className="font-medium">
                        {user.role === "SERVICE_PROVIDER"
                          ? "My Provider Portal"
                          : "Owner Portfolio"}
                      </span>
                    </Link>

                    {user.role !== "SERVICE_PROVIDER" && (
                      <Link
                        href="/guarantors"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-ink hover:bg-canvas transition-colors"
                      >
                        <Shield className="w-4 h-4 text-pine shrink-0" />
                        <span className="font-medium">Guarantors Vault</span>
                      </Link>
                    )}
                  </div>

                  <div className="border-t border-hairline pt-1">
                    <button
                      type="button"
                      id="nav-logout-btn"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#a63026] hover:bg-[#fdecea]/60 transition-colors text-left"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>Log Out</span>
                    </button>
                  </div>
                </div>
              )}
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
