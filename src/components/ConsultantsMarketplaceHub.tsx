"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Compass, Users } from "lucide-react";
import { MarketplaceContent } from "./MarketplaceContent";
import {
  ConsultantsHubClient,
  type PortfolioConsultantEntry,
} from "./ConsultantsHubClient";

type HubTab = "browse" | "engaged";

interface ConsultantsMarketplaceHubProps {
  initialEntries: PortfolioConsultantEntry[];
  projects: { id: string; name: string; status: string; city: string; region: string }[];
  defaultTab?: HubTab;
}

export function ConsultantsMarketplaceHub({
  initialEntries,
  projects,
  defaultTab = "browse",
}: ConsultantsMarketplaceHubProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const resolvedTab: HubTab =
    tabParam === "engaged"
      ? "engaged"
      : tabParam === "browse"
        ? "browse"
        : defaultTab;

  const [activeTab, setActiveTab] = useState<HubTab>(resolvedTab);

  useEffect(() => {
    const param = searchParams.get("tab");
    if (param === "engaged" || param === "browse") {
      setActiveTab(param);
    }
  }, [searchParams]);

  function selectTab(next: HubTab) {
    setActiveTab(next);
    router.replace(next === "browse" ? "/consultants" : "/consultants?tab=engaged", {
      scroll: false,
    });
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Unified Consultants & Marketplace Top Bar */}
      <section className="arch-card rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            Consultants &amp; Marketplace
          </p>
          <h1 className="text-xl sm:text-2xl font-semibold text-ink tracking-tight">
            Browse Available Consultants &amp; Manage Active Engagements
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-canvas border border-hairline shrink-0 self-start md:self-center">
          <button
            type="button"
            id="hub-tab-browse"
            onClick={() => selectTab("browse")}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === "browse"
                ? "bg-pine text-white shadow-xs"
                : "text-ink-secondary hover:text-ink hover:bg-surface"
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Browse Available Consultants
          </button>
          <button
            type="button"
            id="hub-tab-engaged"
            onClick={() => selectTab("engaged")}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === "engaged"
                ? "bg-pine text-white shadow-xs"
                : "text-ink-secondary hover:text-ink hover:bg-surface"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            My Project Consultants
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                activeTab === "engaged"
                  ? "bg-white/20 text-white"
                  : "bg-subtle text-ink-muted"
              }`}
            >
              {initialEntries.length}
            </span>
          </button>
        </div>
      </section>

      {activeTab === "browse" ? (
        <MarketplaceContent embedded />
      ) : (
        <ConsultantsHubClient
          initialEntries={initialEntries}
          projects={projects}
          embedded
        />
      )}
    </div>
  );
}
