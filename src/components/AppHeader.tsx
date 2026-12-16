"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Briefcase, Compass, Plus } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Deals & Projects", icon: Building2, match: (p: string) => p === "/" || p.startsWith("/projects") && p !== "/projects/new" },
  { href: "/marketplace", label: "Provider Directory", icon: Compass, match: (p: string) => p.startsWith("/marketplace") },
  { href: "/provider", label: "Provider Portal", icon: Briefcase, match: (p: string) => p.startsWith("/provider") },
];

export function AppHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-[#f7f5f0]/92 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand mark */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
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
            <span className="hidden sm:inline-block text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-subtle text-ink-secondary border border-hairline">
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
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  active
                    ? "bg-surface text-ink shadow-xs border border-hairline"
                    : "text-ink-secondary hover:text-ink hover:bg-subtle/70"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/projects/new"
            id="nav-new-project-btn"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-sm font-medium bg-pine text-white hover:bg-pine-hover transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>New Project</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
