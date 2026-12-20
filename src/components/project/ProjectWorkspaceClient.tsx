"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  CheckCircle2,
  Compass,
  FolderLock,
  HardHat,
  MapPin,
  Network,
  Scale,
  Shield,
  Users,
} from "lucide-react";
import {
  ASSET_CLASSES,
  DEAL_TYPES,
  SPECIAL_FLAGS,
  daysUntil,
  formatCurrency,
  formatDate,
  parseJsonArray,
  type ServiceCategory,
} from "@/lib/constants";
import type { DocumentType } from "@/lib/information-exchange";
import { buildDataRoomItems } from "@/lib/dataroom-folders";
import { computeProjectStatistics } from "@/lib/project-statistics";
import {
  DEVELOPMENT_PHASE_MAP,
  getDevelopmentPhaseIndex,
  isDevelopmentProject,
  type DevelopmentPhaseKey,
} from "@/lib/development-workflow";
import { StatusBadge } from "@/components/ui";
import { MatchingTab } from "./MatchingTab";
import { BidComparisonTab } from "./BidComparisonTab";
import { ClosingTrackerTab } from "./ClosingTrackerTab";
import { DataRoomTab } from "./DataRoomTab";
import { DataRoomExplorerTab } from "./DataRoomExplorerTab";
import { DevelopmentWorkflowTab } from "./DevelopmentWorkflowTab";
import { InterPartyHubTab } from "./InterPartyHubTab";
import { ProjectStatisticsTab } from "./ProjectStatisticsTab";
import type { ExternalPackagePrefill } from "./ExternalSharePackagesPanel";
import type { SerializedMatchResult, SerializedProject } from "./types";

interface ProjectWorkspaceClientProps {
  initialProject: SerializedProject;
  initialMatches: Record<string, SerializedMatchResult[]>;
}

type WorkspaceTab =
  | "stats"
  | "dataroom"
  | "development"
  | "interparty"
  | "matching"
  | "bids"
  | "closing";

const PROJECT_STAGES = ["SOURCING", "DILIGENCE", "CLOSING", "CLOSED"] as const;

export function ProjectWorkspaceClient({
  initialProject,
  initialMatches,
}: ProjectWorkspaceClientProps) {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab");
  const defaultTab: WorkspaceTab =
    initialTabParam === "consultants"
      ? "closing"
      : initialTabParam === "files" || initialTabParam === "explorer" || initialTabParam === "vault"
        ? "dataroom"
        : initialTabParam === "dev" || initialTabParam === "development"
          ? "development"
          : initialTabParam === "stats" ||
              initialTabParam === "bids" ||
              initialTabParam === "closing" ||
              initialTabParam === "matching" ||
              initialTabParam === "dataroom" ||
              initialTabParam === "interparty"
            ? initialTabParam
            : "stats";

  const [project, setProject] = useState<SerializedProject>(initialProject);
  const [matchesByRequirement, setMatchesByRequirement] =
    useState<Record<string, SerializedMatchResult[]>>(initialMatches);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(defaultTab);
  const [focusedBidReqId, setFocusedBidReqId] = useState<string | null>(null);
  const [focusedMatchingReqId, setFocusedMatchingReqId] = useState<string | null>(null);
  const [dataRoomIntent, setDataRoomIntent] = useState<{
    category: ServiceCategory;
    docType?: DocumentType;
    editDocId?: string;
  } | null>(null);
  const [externalPackagePrefill, setExternalPackagePrefill] =
    useState<ExternalPackagePrefill | null>(null);
  const [updatingStage, setUpdatingStage] = useState(false);

  const clearDataRoomIntent = useCallback(() => {
    setDataRoomIntent(null);
  }, []);

  const clearExternalPackagePrefill = useCallback(() => {
    setExternalPackagePrefill(null);
  }, []);

  // The Vault sits below the Data Room structure — when another tab routes the
  // user into it (upload, edit, package prefill), scroll it into view.
  useEffect(() => {
    if (activeTab !== "dataroom" || (!dataRoomIntent && !externalPackagePrefill)) return;
    const t = window.setTimeout(() => {
      document
        .getElementById("vault-workspace")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
    return () => window.clearTimeout(t);
  }, [activeTab, dataRoomIntent, externalPackagePrefill]);

  const refreshProject = useCallback(async () => {
    const res = await fetch(`/api/projects/${project.id}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setProject(data.project);
      setMatchesByRequirement(data.matchesByRequirement);
    }
  }, [project.id]);

  async function handleStageChange(newStatus: string) {
    setUpdatingStage(true);
    try {
      await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      await refreshProject();
    } finally {
      setUpdatingStage(false);
    }
  }

  const dealTypeLabel =
    DEAL_TYPES.find((d) => d.value === project.dealType)?.label ?? project.dealType;
  const assetClassLabel =
    ASSET_CLASSES.find((a) => a.value === project.assetClass)?.label ?? project.assetClass;
  const flags = parseJsonArray(project.specialFlags);
  const ltv =
    project.purchasePrice > 0 && project.loanAmount > 0
      ? Math.round((project.loanAmount / project.purchasePrice) * 1000) / 10
      : 0;
  const daysLeft = daysUntil(project.targetCloseDate);
  const stats = computeProjectStatistics(project);

  const totalBids = project.requirements.reduce((sum, r) => sum + r.bids.length, 0);
  const awardedCount = project.requirements.filter((r) => r.status === "AWARDED").length;
  const completedMilestones = project.milestones.filter((m) => m.status === "COMPLETED").length;
  const totalDataRoomFiles = buildDataRoomItems({
    documents: project.documents ?? [],
    portfolioRecords: project.portfolioRecords ?? [],
    projectGuarantors: project.projectGuarantors ?? [],
  }).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          All Canadian Projects
        </Link>

        <div className="flex items-center gap-2">
          <span className="text-xs text-ink-muted">Deal Stage:</span>
          <select
            aria-label="Project Stage"
            disabled={updatingStage}
            value={project.status}
            onChange={(e) => handleStageChange(e.target.value)}
            className="px-2.5 py-1 text-xs font-medium rounded-md border border-hairline bg-surface text-ink focus:outline-none focus:border-pine"
          >
            {PROJECT_STAGES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Deal Architectural Header Card */}
      <section className="arch-card rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {project.imageUrl && (
          <div className="lg:col-span-4 relative min-h-[200px] bg-subtle">
            <img
              src={project.imageUrl}
              alt={project.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute top-3 left-3 flex items-center gap-2">
              <span className="font-mono text-[11px] font-medium px-2.5 py-1 rounded bg-black/60 text-white backdrop-blur-xs">
                {project.code}
              </span>
              <StatusBadge status={project.status} />
            </div>
          </div>
        )}

        <div className="lg:col-span-8 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
              <span className="px-2.5 py-0.5 rounded bg-pine-soft text-pine font-medium">
                {dealTypeLabel}
              </span>
              <span className="px-2.5 py-0.5 rounded bg-subtle text-ink border border-hairline">
                {assetClassLabel}
              </span>
              <span className="inline-flex items-center gap-1 text-ink-muted">
                <MapPin className="w-3.5 h-3.5" />
                {project.address}, {project.city}, {project.region}
              </span>
            </div>

            <h1 className="font-editorial text-3xl sm:text-4xl text-ink leading-tight">
              {project.name}
            </h1>

            <p className="text-sm text-ink-secondary leading-relaxed">
              {project.description}
            </p>

            {flags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {flags.map((flagCode) => {
                  const meta = SPECIAL_FLAGS.find((f) => f.value === flagCode);
                  return (
                    <span
                      key={flagCode}
                      className="text-[11px] font-medium px-2 py-0.5 rounded bg-canvas border border-hairline text-ink-secondary"
                    >
                      {meta?.label ?? flagCode}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-hairline">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                {project.dealType === "GROUND_UP_DEVELOPMENT" ? "Project Cost" : "Purchase Price"}
              </p>
              <p className="mt-0.5 text-base font-mono font-semibold tabular-nums text-ink">
                {formatCurrency(project.purchasePrice, "CAD", true)}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-ink-muted">Requested Debt</p>
              <p className="mt-0.5 text-base font-mono font-semibold tabular-nums text-ink">
                {project.loanAmount > 0
                  ? `${formatCurrency(project.loanAmount, "CAD", true)} (${ltv}%)`
                  : "All-Cash"}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-ink-muted">Building & Site Stats</p>
              <p className="mt-0.5 text-base font-mono font-semibold tabular-nums text-ink">
                {project.squareFeet.toLocaleString("en-CA")} SF
                {project.storeys ? ` · ${project.storeys}F` : ""}
                {project.units ? ` · ${project.units}u` : ""}
              </p>
              {(project.lotAreaSqFt || project.zoningCode) && (
                <p className="text-[11px] text-ink-muted font-mono truncate">
                  {project.lotAreaSqFt
                    ? `${(project.squareFeet / project.lotAreaSqFt).toFixed(1)}x FSR`
                    : ""}
                  {project.lotAreaSqFt && project.zoningCode ? " · " : ""}
                  {project.zoningCode || ""}
                </p>
              )}
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-ink-muted">Target Closing</p>
              <p className="mt-0.5 text-sm font-semibold text-ink flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-pine" />
                {formatDate(project.targetCloseDate)}
              </p>
              <p className="text-[11px] font-mono text-pine">
                {daysLeft > 0 ? `${daysLeft} days out` : "Closing window"}
              </p>
            </div>
          </div>

          {/* Underwriting & Operating Statistics Snapshot Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-canvas border border-hairline text-xs">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <span>
                <span className="text-ink-muted">
                  {stats.isProjectedStack ? "Proj. Capital Stack: " : "Capital Stack: "}
                </span>
                <strong className="font-mono text-ink">
                  {stats.debtPctOfCost.toFixed(0)}% Debt / {stats.equityPctOfCost.toFixed(0)}% Equity
                </strong>
              </span>
              {(stats.projectedNoi || stats.inPlaceNoi) && (
                <span>
                  <span className="text-ink-muted">
                    {stats.projectedNoi ? "Proj. NOI: " : "In-Place NOI: "}
                  </span>
                  <strong className="font-mono text-ink">
                    {formatCurrency(stats.projectedNoi || stats.inPlaceNoi || 0, "CAD", true)}
                  </strong>
                  {stats.yieldOnCostPct ? (
                    <span className="font-mono text-pine ml-1">
                      ({stats.yieldOnCostPct.toFixed(2)}% YoC)
                    </span>
                  ) : stats.goingInCapRatePct ? (
                    <span className="font-mono text-pine ml-1">
                      ({stats.goingInCapRatePct.toFixed(2)}% cap)
                    </span>
                  ) : null}
                </span>
              )}
              {stats.projectedOperatingExpenses && (
                <span>
                  <span className="text-ink-muted">Proj. OpEx: </span>
                  <strong className="font-mono text-ink">
                    {formatCurrency(stats.projectedOperatingExpenses, "CAD", true)}
                  </strong>
                  {stats.expenseRatioPct !== null && (
                    <span className="font-mono text-ink-muted ml-1">
                      ({stats.expenseRatioPct.toFixed(0)}%)
                    </span>
                  )}
                </span>
              )}
              {stats.hasConstructionBudget && (
                <span>
                  <span className="text-ink-muted">Budget: </span>
                  <strong className="font-mono text-ink">
                    {formatCurrency(stats.constructionBudgetTotal, "CAD", true)}
                  </strong>
                </span>
              )}
              {project.occupancyPct !== null && (
                <span>
                  <span className="text-ink-muted">Occ: </span>
                  <strong className="font-mono text-ink">{project.occupancyPct.toFixed(1)}%</strong>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {project.statsVerifiedFromDocs && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-pine-soft text-pine">
                  <CheckCircle2 className="w-3 h-3" />
                  Doc-Verified
                </span>
              )}
              {activeTab !== "stats" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("stats")}
                  className="text-[11px] font-semibold text-pine hover:underline"
                >
                  Full Stats →
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Workspace Navigation — split down the middle:
          left = Project Management, right = Service Provider Marketplace */}
      {(() => {
        type TabDef = {
          id: WorkspaceTab;
          label: string;
          icon: typeof BarChart3;
          badge: string;
          tone: "pine" | "brass" | "neutral";
        };
        const isDev = isDevelopmentProject(project);
        const devPhaseKey = (project.developmentPhase || "PRE_DEVELOPMENT") as DevelopmentPhaseKey;
        const devPhaseIdx = getDevelopmentPhaseIndex(devPhaseKey);
        const devPhaseShort =
          DEVELOPMENT_PHASE_MAP[devPhaseKey]?.shortLabel.replace(/^\d+\.\s*/, "") ?? "Pre-Dev";

        const managementTabs: TabDef[] = [
          {
            id: "stats",
            label: "Project Statistics",
            icon: BarChart3,
            badge: stats.isProjectedStack ? "Projected" : "Closed",
            tone: stats.isProjectedStack ? "brass" : "pine",
          },
          {
            id: "dataroom",
            label: "Data Room & Vault",
            icon: FolderLock,
            badge: `${totalDataRoomFiles} files`,
            tone: "pine",
          },
          {
            id: "development",
            label: "Development",
            icon: HardHat,
            badge: isDev ? `P${devPhaseIdx + 1}/6 · ${devPhaseShort}` : "Optional",
            tone: isDev ? "brass" : "neutral",
          },
          {
            id: "interparty",
            label: "Inter-Party & Privacy",
            icon: Network,
            badge:
              project.partyVisibilityMode === "CONNECTED"
                ? "Connected"
                : project.partyVisibilityMode === "PM_MEDIATED"
                  ? "PM-Mediated"
                  : "Blind",
            tone: project.partyVisibilityMode === "CONNECTED" ? "pine" : "brass",
          },
        ];
        const marketplaceTabs: TabDef[] = [
          {
            id: "matching",
            label: "Service Matching",
            icon: Compass,
            badge: String(project.requirements.length),
            tone: "neutral",
          },
          {
            id: "bids",
            label: "Bids",
            icon: Scale,
            badge: String(totalBids),
            tone: totalBids > 0 ? "brass" : "neutral",
          },
          {
            id: "closing",
            label: "Consultants & Progress",
            icon: Users,
            badge: `${awardedCount}/${project.requirements.length} · ${completedMilestones}/${project.milestones.length}`,
            tone: "pine",
          },
        ];

        const renderTab = (t: TabDef) => {
          const active = activeTab === t.id;
          const Icon = t.icon;
          const badgeClass = active
            ? "bg-white/20 text-white"
            : t.tone === "pine"
              ? "bg-pine-soft text-pine"
              : t.tone === "brass"
                ? "bg-brass-soft text-brass"
                : "bg-subtle text-ink-secondary";
          return (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`w-full min-w-0 h-full flex flex-col items-start justify-between gap-1.5 px-3 py-2.5 rounded-lg text-left text-sm font-medium transition-colors ${
                active
                  ? "bg-pine text-white shadow-xs"
                  : "bg-surface text-ink-secondary border border-hairline hover:text-ink hover:border-pine/40"
              }`}
            >
              <span className="flex items-center gap-2 min-w-0 w-full">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.label}</span>
              </span>
              <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded truncate max-w-full ${badgeClass}`}>
                {t.badge}
              </span>
            </button>
          );
        };

        const renderSection = (
          title: string,
          subtitle: string,
          tabs: TabDef[],
          gridColsClass: string,
          aside?: ReactNode
        ) => (
          <div className="flex flex-col gap-2.5 min-w-0">
            <div className="flex items-end justify-between gap-2 min-h-[2.25rem]">
              <div className="min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-wider text-pine font-semibold">
                  {title}
                </p>
                <p className="text-[11px] text-ink-muted truncate">{subtitle}</p>
              </div>
              {aside}
            </div>
            <div className={`grid ${gridColsClass} gap-2 auto-rows-fr`}>
              {tabs.map(renderTab)}
            </div>
          </div>
        );

        const managerBadgeLabel =
          project.developmentManagementMode === "OWNER_LED"
            ? `DM: Owner (${project.sponsorName})`
            : project.developmentManagementMode === "CO_DEVELOPMENT"
              ? `Co-DM: Owner + ${project.developmentManagerContact || project.developmentManagerName || "DM"}`
              : project.developmentManagerName
                ? `DM: ${project.developmentManagerContact || project.developmentManagerName}`
                : project.propertyManagerName
                  ? `PM: ${project.propertyManagerContact || project.propertyManagerName}`
                  : `Owner: ${project.sponsorName}`;

        const showDmIcon =
          project.developmentManagementMode === "OWNER_LED" ||
          project.developmentManagementMode === "CO_DEVELOPMENT" ||
          Boolean(project.developmentManagerName);

        return (
          <div
            role="tablist"
            aria-label="Property Workspace Views"
            className="grid grid-cols-1 lg:grid-cols-2 border-b border-hairline pb-3 gap-y-4"
          >
            <div className="lg:pr-5">
              {renderSection(
                "Project Management",
                "Statistics, files, development phases & party access",
                managementTabs,
                "grid-cols-2 xl:grid-cols-4",
                <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] text-ink-muted shrink-0">
                  {showDmIcon ? (
                    <HardHat className="w-3.5 h-3.5 text-brass" />
                  ) : (
                    <Shield className="w-3.5 h-3.5 text-pine" />
                  )}
                  <span className="max-w-[200px] truncate">{managerBadgeLabel}</span>
                </span>
              )}
            </div>
            <div className="lg:pl-5 lg:border-l lg:border-hairline">
              {renderSection(
                "Service Provider Marketplace",
                "Match, compare bids and manage engaged consultants",
                marketplaceTabs,
                "grid-cols-1 sm:grid-cols-3"
              )}
            </div>
          </div>
        );
      })()}

      {/* Active Tab Content */}
      <div>
        {activeTab === "stats" && (
          <ProjectStatisticsTab project={project} onRefresh={refreshProject} />
        )}

        {activeTab === "development" && (
          <DevelopmentWorkflowTab
            project={project}
            onRefresh={refreshProject}
            onOpenMatching={() => setActiveTab("matching")}
          />
        )}

        {activeTab === "dataroom" && (
          <div className="space-y-8">
            {/* Top: Data Room folder structure, files & export */}
            <div id="dataroom-structure">
              <DataRoomExplorerTab
                project={project}
                onRefresh={refreshProject}
                onOpenVaultUpload={() =>
                  document
                    .getElementById("vault-workspace")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
              />
            </div>

            {/* Bottom: Vault uploads, checklists, requests & sharing */}
            <div id="vault-workspace" className="scroll-mt-4 space-y-4">
              <div className="flex items-center gap-3">
                <FolderLock className="w-4 h-4 text-pine" />
                <span className="font-mono text-[11px] uppercase tracking-wider text-pine font-medium">
                  Vault · Uploads, Checklists, Requests &amp; Sharing
                </span>
                <div className="flex-1 h-px bg-hairline" />
              </div>
              <DataRoomTab
                project={project}
                onRefresh={refreshProject}
                initialDiscipline={dataRoomIntent?.category}
                prefillDocType={dataRoomIntent?.docType ?? null}
                editDocId={dataRoomIntent?.editDocId ?? null}
                onConsumeIntent={clearDataRoomIntent}
                externalPackagePrefill={externalPackagePrefill}
                onConsumeExternalPrefill={clearExternalPackagePrefill}
              />
            </div>
          </div>
        )}

        {activeTab === "interparty" && (
          <InterPartyHubTab project={project} onRefresh={refreshProject} />
        )}

        {activeTab === "matching" && (
          <MatchingTab
            project={project}
            matchesByRequirement={matchesByRequirement}
            initialRequirementId={focusedMatchingReqId}
            onRefresh={refreshProject}
            onOpenBidsForRequirement={(reqId) => {
              setFocusedBidReqId(reqId);
              setActiveTab("bids");
            }}
            onOpenDataRoom={(opts) => {
              setDataRoomIntent(opts);
              setActiveTab("dataroom");
            }}
          />
        )}

        {activeTab === "bids" && (
          <BidComparisonTab
            project={project}
            initialRequirementId={focusedBidReqId}
            onRefresh={refreshProject}
            onGoToClosing={() => setActiveTab("closing")}
          />
        )}

        {activeTab === "closing" && (
          <ClosingTrackerTab
            project={project}
            onRefresh={refreshProject}
            onStageChange={handleStageChange}
            onOpenDataRoom={(opts) => {
              setDataRoomIntent(opts);
              setActiveTab("dataroom");
            }}
            onOpenMatchingForRequirement={(reqId) => {
              setFocusedMatchingReqId(reqId);
              setActiveTab("matching");
            }}
            onSendExternalPackage={(prefill) => {
              setExternalPackagePrefill(prefill);
              setActiveTab("dataroom");
            }}
          />
        )}
      </div>
    </div>
  );
}
