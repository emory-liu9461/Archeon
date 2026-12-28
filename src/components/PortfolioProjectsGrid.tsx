"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calendar,
  EyeOff,
  Factory,
  FileSearch,
  FileSignature,
  Filter,
  HardHat,
  Home,
  KeyRound,
  MapPin,
  Network,
  Receipt,
  Shield,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  ASSET_CLASSES,
  daysUntil,
  formatCurrency,
  formatDate,
} from "@/lib/constants";
import { classifyProject } from "@/lib/project-lifecycle";
import { StatusBadge } from "@/components/ui";

export type PortfolioStageCategory =
  | "DUE_DILIGENCE"
  | "UNDER_CONTRACT"
  | "DEVELOPMENT"
  | "VALUE_ADD"
  | "STABILIZED";

export type ProjectSectorFilter = "ALL" | "INDUSTRIAL" | "COMMERCIAL" | "RESIDENTIAL";

export interface PortfolioCardProject {
  id: string;
  code: string;
  name: string;
  address: string;
  city: string;
  region: string;
  imageUrl: string | null;
  status: string;
  dealType: string;
  propertyCategory: string | null;
  closingPhase: string | null;
  assetClass: string;
  partyVisibilityMode: string;
  developmentManagementMode: string | null;
  developmentManagerName: string | null;
  developmentManagerContact: string | null;
  propertyManagerName: string | null;
  propertyManagerContact: string | null;
  purchasePrice: number;
  inPlaceNoi: number | null;
  squareFeet: number;
  targetCloseDate: string;
  reqTotal: number;
  reqAwarded: number;
  openBidsCount: number;
  connectedPartyCount: number;
  leaseCount: number;
  billCount: number;
  handoffCount: number;
}

const ASSET_CLASS_MAP = Object.fromEntries(ASSET_CLASSES.map((a) => [a.value, a.label]));

const CATEGORY_META: {
  key: PortfolioStageCategory;
  label: string;
  description: string;
  badgeClass: string;
  accentBorderClass: string;
  iconBgClass: string;
  dotClass: string;
  icon: typeof FileSignature;
}[] = [
  {
    key: "DUE_DILIGENCE",
    label: "Due Diligence",
    description: "Pre-under-contract deals being underwritten & evaluated prior to formal APS signing",
    badgeClass: "bg-[#efeafd] text-[#5538a6] border border-[#d6cbf7]",
    accentBorderClass: "border-l-[#5538a6]",
    iconBgClass: "bg-[#efeafd] text-[#5538a6]",
    dotClass: "bg-[#5538a6]",
    icon: FileSearch,
  },
  {
    key: "UNDER_CONTRACT",
    label: "Under Contract",
    description: "Formally signed APS acquisitions in closing conditions & financing",
    badgeClass: "bg-brass-soft text-brass border border-brass/25",
    accentBorderClass: "border-l-brass",
    iconBgClass: "bg-brass-soft text-brass",
    dotClass: "bg-brass",
    icon: FileSignature,
  },
  {
    key: "DEVELOPMENT",
    label: "Development",
    description: "Ground-up new builds & land development moving through permits and construction",
    badgeClass: "bg-[#f3ece0] text-[#8a5a18] border border-[#e2cfa8]",
    accentBorderClass: "border-l-[#a66d1c]",
    iconBgClass: "bg-[#f3ece0] text-[#8a5a18]",
    dotClass: "bg-[#a66d1c]",
    icon: HardHat,
  },
  {
    key: "VALUE_ADD",
    label: "Value-Add",
    description: "Existing buildings undergoing renovation, repositioning, or lease-up",
    badgeClass: "bg-[#e7f0fb] text-[#1d4f8c] border border-[#c5dbf5]",
    accentBorderClass: "border-l-[#1d4f8c]",
    iconBgClass: "bg-[#e7f0fb] text-[#1d4f8c]",
    dotClass: "bg-[#1d4f8c]",
    icon: TrendingUp,
  },
  {
    key: "STABILIZED",
    label: "Stabilized",
    description: "Income-producing properties managed for steady NOI & cash flow",
    badgeClass: "bg-pine-soft text-pine border border-pine/20",
    accentBorderClass: "border-l-pine",
    iconBgClass: "bg-pine-soft text-pine",
    dotClass: "bg-pine",
    icon: Sparkles,
  },
];

const SECTOR_FILTERS: {
  key: ProjectSectorFilter;
  label: string;
  icon: typeof Building2;
}[] = [
  { key: "ALL", label: "All", icon: Filter },
  { key: "INDUSTRIAL", label: "Industrial", icon: Factory },
  { key: "COMMERCIAL", label: "Commercial", icon: Building2 },
  { key: "RESIDENTIAL", label: "Residential", icon: Home },
];

export function getPortfolioCategory(project: PortfolioCardProject): PortfolioStageCategory {
  const cls = classifyProject(project);
  if (
    project.closingPhase === "DUE_DILIGENCE" ||
    (cls.closingPhase === "PRE_CLOSE" &&
      (project.status === "SOURCING" ||
        project.status === "UNDERWRITING" ||
        project.status === "DRAFT"))
  ) {
    return "DUE_DILIGENCE";
  }
  if (cls.closingPhase === "PRE_CLOSE") {
    return "UNDER_CONTRACT";
  }
  if (cls.projectType === "NEW_BUILD_DEVELOPMENT") {
    return "DEVELOPMENT";
  }
  if (cls.projectType === "EXISTING_VALUE_ADD") {
    return "VALUE_ADD";
  }
  return "STABILIZED";
}

export function getProjectSectorLabel(assetClass: string): "Industrial" | "Commercial" | "Residential" {
  switch (assetClass) {
    case "INDUSTRIAL":
    case "SELF_STORAGE":
    case "DATA_CENTER":
      return "Industrial";
    case "MULTIFAMILY":
      return "Residential";
    case "OFFICE":
    case "RETAIL":
    case "HOSPITALITY":
    case "MIXED_USE":
    default:
      return "Commercial";
  }
}

function matchesSector(assetClass: string, sector: ProjectSectorFilter): boolean {
  if (sector === "ALL") return true;
  if (sector === "INDUSTRIAL") {
    return assetClass === "INDUSTRIAL" || assetClass === "SELF_STORAGE" || assetClass === "DATA_CENTER";
  }
  if (sector === "RESIDENTIAL") {
    return assetClass === "MULTIFAMILY" || assetClass === "MIXED_USE";
  }
  if (sector === "COMMERCIAL") {
    return (
      assetClass === "OFFICE" ||
      assetClass === "RETAIL" ||
      assetClass === "HOSPITALITY" ||
      assetClass === "MIXED_USE"
    );
  }
  return true;
}

export function PortfolioProjectsGrid({
  projects,
  providerCount,
}: {
  projects: PortfolioCardProject[];
  providerCount: number;
}) {
  const [selectedCategory, setSelectedCategory] = useState<PortfolioStageCategory | "ALL">("ALL");
  const [selectedSector, setSelectedSector] = useState<ProjectSectorFilter>("ALL");

  const sectorFiltered = useMemo(
    () => projects.filter((p) => matchesSector(p.assetClass, selectedSector)),
    [projects, selectedSector]
  );

  const groupedByCategory = useMemo(() => {
    const map: Record<PortfolioStageCategory, PortfolioCardProject[]> = {
      DUE_DILIGENCE: [],
      UNDER_CONTRACT: [],
      DEVELOPMENT: [],
      VALUE_ADD: [],
      STABILIZED: [],
    };
    for (const p of sectorFiltered) {
      map[getPortfolioCategory(p)].push(p);
    }
    return map;
  }, [sectorFiltered]);

  const visibleCategories =
    selectedCategory === "ALL"
      ? CATEGORY_META
      : CATEGORY_META.filter((c) => c.key === selectedCategory);

  return (
    <section className="space-y-5">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">
            Properties &amp; Projects ({sectorFiltered.length}
            {selectedSector !== "ALL" ? ` of ${projects.length}` : ""})
          </h2>
          <p className="text-xs text-ink-secondary">
            Organized from pre-contract Due Diligence through Under Contract, Development,
            Value-Add, and Stabilized — filter by Industrial, Commercial, or Residential.
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-4 shrink-0">
          <Link
            href="/guarantors"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-pine hover:underline whitespace-nowrap"
          >
            Guarantor Profiles
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/consultants"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-pine hover:underline whitespace-nowrap"
          >
            Browse Canadian Providers ({providerCount})
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Single-Row Category & Project Type Filter Bar */}
      <div className="arch-card rounded-xl px-3 py-2 overflow-x-auto">
        <div className="flex items-center justify-between gap-2.5 flex-nowrap min-w-max">
          {/* Category Segmented Pills */}
          <div className="flex items-center gap-1.5 flex-nowrap">
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted font-semibold shrink-0">
              Category
            </span>
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-canvas border border-hairline">
              <button
                type="button"
                id="filter-cat-all"
                onClick={() => setSelectedCategory("ALL")}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  selectedCategory === "ALL"
                    ? "bg-pine text-white shadow-xs"
                    : "text-ink-secondary hover:text-ink hover:bg-surface"
                }`}
              >
                All ({sectorFiltered.length})
              </button>
              {CATEGORY_META.map((cat) => {
                const count = groupedByCategory[cat.key].length;
                const active = selectedCategory === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    id={`filter-cat-${cat.key.toLowerCase()}`}
                    onClick={() => setSelectedCategory(cat.key)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? "bg-pine text-white shadow-xs"
                        : "text-ink-secondary hover:text-ink hover:bg-surface"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        active ? "bg-white" : cat.dotClass
                      }`}
                    />
                    <span>{cat.label}</span>
                    <span
                      className={`font-mono text-[10px] ${
                        active ? "text-white/85" : "text-ink-muted"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-5 w-px bg-hairline shrink-0" />

          {/* Project Type Segmented Pills (Industrial / Commercial / Residential) */}
          <div className="flex items-center gap-1.5 flex-nowrap">
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted font-semibold shrink-0">
              Type
            </span>
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-canvas border border-hairline">
              {SECTOR_FILTERS.map((sec) => {
                const Icon = sec.icon;
                const active = selectedSector === sec.key;
                const secCount = projects.filter((p) => matchesSector(p.assetClass, sec.key)).length;
                return (
                  <button
                    key={sec.key}
                    type="button"
                    id={`filter-type-${sec.key.toLowerCase()}`}
                    onClick={() => setSelectedSector(sec.key)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? "bg-ink text-white shadow-xs"
                        : "text-ink-secondary hover:text-ink hover:bg-surface"
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span>{sec.label}</span>
                    <span
                      className={`font-mono text-[10px] ${
                        active ? "text-white/80" : "text-ink-muted"
                      }`}
                    >
                      {secCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Categorized Sections */}
      <div className="space-y-8">
        {visibleCategories.map((cat) => {
          const items = groupedByCategory[cat.key];
          const Icon = cat.icon;

          return (
            <div key={cat.key} className="space-y-4">
              {/* Prominent Category Section Header Banner */}
              <div
                className={`rounded-xl bg-surface border border-hairline border-l-4 ${cat.accentBorderClass} px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${cat.iconBgClass}`}
                  >
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg sm:text-xl font-bold tracking-tight text-ink leading-none">
                        {cat.label}
                      </h3>
                      <span
                        className={`font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${cat.badgeClass}`}
                      >
                        {items.length} {items.length === 1 ? "Project" : "Projects"}
                      </span>
                    </div>
                    <p className="text-xs text-ink-secondary mt-1">{cat.description}</p>
                  </div>
                </div>
                {selectedSector !== "ALL" && (
                  <span className="font-mono text-[10px] uppercase px-2.5 py-1 rounded-md bg-ink text-white font-semibold shrink-0">
                    Type: {selectedSector}
                  </span>
                )}
              </div>

              {items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-hairline bg-canvas/70 px-5 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-ink-muted">
                    No{" "}
                    {selectedSector !== "ALL" ? `${selectedSector.toLowerCase()} ` : ""}
                    projects currently in <strong>{cat.label}</strong>.
                  </p>
                  {selectedSector !== "ALL" && (
                    <button
                      type="button"
                      onClick={() => setSelectedSector("ALL")}
                      className="text-xs font-semibold text-pine hover:underline self-start sm:self-auto"
                    >
                      Show All Project Types
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {items.map((project) => {
                    const daysLeft = daysUntil(project.targetCloseDate);
                    const cls = classifyProject(project);
                    const sectorLabel = getProjectSectorLabel(project.assetClass);

                    return (
                      <article
                        key={project.id}
                        className="arch-card arch-card-hover rounded-xl overflow-hidden flex flex-col"
                      >
                        {/* Architectural image banner */}
                        <Link
                          href={`/projects/${project.id}`}
                          className="relative block h-44 bg-subtle overflow-hidden group"
                        >
                          {project.imageUrl && (
                            <img
                              src={project.imageUrl}
                              alt={project.name}
                              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                          <div className="absolute top-3 left-4 right-4 flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-medium px-2.5 py-1 rounded bg-black/55 text-white backdrop-blur-xs">
                              {project.code}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-mono uppercase px-2 py-0.5 rounded backdrop-blur-xs ${
                                  project.partyVisibilityMode === "CONNECTED"
                                    ? "bg-pine/85 text-white"
                                    : "bg-black/65 text-[#f0d8a8]"
                                }`}
                              >
                                {project.partyVisibilityMode === "CONNECTED" ? (
                                  <Network className="w-3 h-3" />
                                ) : (
                                  <EyeOff className="w-3 h-3" />
                                )}
                                {project.partyVisibilityMode === "CONNECTED"
                                  ? "Connected Network"
                                  : project.partyVisibilityMode === "PM_MEDIATED"
                                    ? "PM-Mediated"
                                    : "Blind / Private"}
                              </span>
                              <StatusBadge status={project.status} className="shadow-xs" />
                            </div>
                          </div>
                          <div className="absolute bottom-3 left-4 right-4 text-white">
                            <p className="text-xs font-medium text-white/85 flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5" />
                              {project.address}, {project.city}, {project.region}
                            </p>
                            <h3 className="mt-0.5 text-xl font-semibold leading-snug tracking-tight">
                              {project.name}
                            </h3>
                          </div>
                        </Link>

                        {/* Body */}
                        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                          <div className="space-y-4">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                              <span
                                className={`px-2 py-0.5 rounded font-semibold ${
                                  cls.isNewBuildLand
                                    ? "bg-brass-soft text-brass"
                                    : "bg-pine-soft text-pine"
                                }`}
                              >
                                {cls.shortBadge}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded font-mono text-[10px] uppercase font-semibold ${
                                  cls.closingPhase === "POST_CLOSE"
                                    ? "bg-pine text-white"
                                    : "bg-canvas text-ink border border-hairline"
                                }`}
                              >
                                {cls.closingBadge}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-subtle text-ink font-medium border border-hairline">
                                {sectorLabel} ·{" "}
                                {ASSET_CLASS_MAP[project.assetClass] ?? project.assetClass}
                              </span>
                              {(project.developmentManagementMode === "OWNER_LED" ||
                                project.developmentManagementMode === "CO_DEVELOPMENT" ||
                                project.developmentManagerName) && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-brass font-medium">
                                  <HardHat className="w-3 h-3" />
                                  {project.developmentManagementMode === "OWNER_LED"
                                    ? "DM: Owner-Led"
                                    : project.developmentManagementMode === "CO_DEVELOPMENT"
                                      ? `Co-DM: Owner + ${project.developmentManagerContact || project.developmentManagerName || "DM"}`
                                      : `DM: ${project.developmentManagerContact || project.developmentManagerName}`}
                                </span>
                              )}
                              {project.propertyManagerName && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-pine font-medium">
                                  <KeyRound className="w-3 h-3" />
                                  PM: {project.propertyManagerContact || project.propertyManagerName}
                                </span>
                              )}
                            </div>

                            {/* Highlighted Portfolio Metrics Strip */}
                            <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-canvas border border-hairline">
                              <div>
                                <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
                                  Asset Value
                                </p>
                                <p className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-ink">
                                  {formatCurrency(project.purchasePrice, "CAD", true)}
                                </p>
                              </div>
                              <div className="border-l border-hairline pl-3">
                                <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
                                  In-Place NOI
                                </p>
                                <p className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-pine">
                                  {project.inPlaceNoi
                                    ? formatCurrency(project.inPlaceNoi, "CAD", true)
                                    : `${project.squareFeet.toLocaleString("en-CA")} SF`}
                                </p>
                              </div>
                              <div className="border-l border-hairline pl-3">
                                <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
                                  Target Close
                                </p>
                                <p className="mt-0.5 text-sm font-medium tabular-nums text-ink flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                                  <span>
                                    {daysLeft > 0
                                      ? `${daysLeft}d`
                                      : formatDate(project.targetCloseDate)}
                                  </span>
                                </p>
                              </div>
                            </div>

                            {/* Portfolio Operations & Connected Parties Summary */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-secondary">
                              <span className="inline-flex items-center gap-1">
                                <Receipt className="w-3.5 h-3.5 text-brass" />
                                {project.leaseCount} leases · {project.billCount} bills
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Users className="w-3.5 h-3.5 text-pine" />
                                {project.connectedPartyCount} related parties ({project.reqAwarded}/
                                {project.reqTotal} awarded)
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Network className="w-3.5 h-3.5 text-pine" />
                                {project.handoffCount} inter-party handoffs
                              </span>
                            </div>
                          </div>

                          {/* Quick jump footer */}
                          <div className="flex items-center justify-between gap-2 pt-3 border-t border-hairline">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              {(project.dealType === "GROUND_UP_DEVELOPMENT" ||
                                project.dealType === "VALUE_ADD_REHAB" ||
                                project.developmentManagementMode === "OWNER_LED" ||
                                project.developmentManagementMode === "CO_DEVELOPMENT" ||
                                project.developmentManagerName) && (
                                <Link
                                  href={`/projects/${project.id}?tab=development`}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md bg-brass-soft text-brass border border-[#e4d3b3] hover:opacity-90 transition-opacity whitespace-nowrap"
                                >
                                  <HardHat className="w-3 h-3 shrink-0" />
                                  Dev Workflow
                                </Link>
                              )}
                              <Link
                                href={`/projects/${project.id}?tab=interparty`}
                                className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md bg-subtle text-ink hover:bg-muted transition-colors whitespace-nowrap"
                              >
                                <Shield className="w-3 h-3 text-pine shrink-0" />
                                Privacy &amp; Routing
                              </Link>
                              <Link
                                href={`/projects/${project.id}?tab=matching`}
                                className="text-[11px] font-medium px-2 py-1 rounded-md bg-canvas border border-hairline text-ink-secondary hover:text-ink transition-colors whitespace-nowrap"
                              >
                                Match Parties
                              </Link>
                              {project.openBidsCount > 0 && (
                                <Link
                                  href={`/projects/${project.id}?tab=bids`}
                                  className="text-[11px] font-medium px-2 py-1 rounded-md bg-brass-soft text-brass border border-[#e4d3b3] whitespace-nowrap"
                                >
                                  Bids ({project.openBidsCount})
                                </Link>
                              )}
                            </div>
                            <Link
                              href={`/projects/${project.id}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-pine hover:text-pine-hover shrink-0 whitespace-nowrap"
                            >
                              Open Portfolio Vault
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
