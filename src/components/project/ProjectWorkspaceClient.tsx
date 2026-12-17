"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  CheckCircle2,
  Compass,
  FolderLock,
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
import { StatusBadge } from "@/components/ui";
import { MatchingTab } from "./MatchingTab";
import { BidComparisonTab } from "./BidComparisonTab";
import { ClosingTrackerTab } from "./ClosingTrackerTab";
import { DataRoomTab } from "./DataRoomTab";
import { DataRoomExplorerTab } from "./DataRoomExplorerTab";
import { InterPartyHubTab } from "./InterPartyHubTab";
import { ProjectStatisticsTab } from "./ProjectStatisticsTab";
import type { ExternalPackagePrefill } from "./ExternalSharePackagesPanel";
import type { SerializedMatchResult, SerializedProject } from "./types";

interface ProjectWorkspaceClientProps {
  initialProject: SerializedProject;
  initialMatches: Record<string, SerializedMatchResult[]>;
}

type WorkspaceTab = "stats" | "dataroom" | "interparty" | "matching" | "bids" | "closing";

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

      {/* Workspace Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Property Workspace Views"
        className="flex flex-wrap items-center gap-2 border-b border-hairline pb-3"
      >
        <button
          id="tab-stats"
          role="tab"
          aria-selected={activeTab === "stats"}
          type="button"
          onClick={() => setActiveTab("stats")}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "stats"
              ? "bg-pine text-white shadow-xs"
              : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Project Statistics</span>
          <span
            className={`font-mono text-xs px-1.5 py-0.5 rounded ${
              activeTab === "stats"
                ? "bg-white/20 text-white"
                : stats.isProjectedStack
                  ? "bg-brass-soft text-brass"
                  : "bg-pine-soft text-pine"
            }`}
          >
            {stats.isProjectedStack ? "Projected" : "Closed"}
          </span>
        </button>

        <button
          id="tab-dataroom"
          role="tab"
          aria-selected={activeTab === "dataroom"}
          type="button"
          onClick={() => setActiveTab("dataroom")}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "dataroom"
              ? "bg-pine text-white shadow-xs"
              : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
          }`}
        >
          <FolderLock className="w-4 h-4" />
          <span>Data Room &amp; Vault</span>
          <span
            className={`font-mono text-xs px-1.5 py-0.5 rounded ${
              activeTab === "dataroom" ? "bg-white/20 text-white" : "bg-pine-soft text-pine"
            }`}
          >
            {totalDataRoomFiles} files
          </span>
        </button>

        <button
          id="tab-interparty"
          role="tab"
          aria-selected={activeTab === "interparty"}
          type="button"
          onClick={() => setActiveTab("interparty")}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "interparty"
              ? "bg-pine text-white shadow-xs"
              : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
          }`}
        >
          <Network className="w-4 h-4" />
          <span>Inter-Party & Privacy</span>
          <span
            className={`font-mono text-xs px-1.5 py-0.5 rounded ${
              activeTab === "interparty"
                ? "bg-white/20 text-white"
                : project.partyVisibilityMode === "CONNECTED"
                  ? "bg-pine-soft text-pine"
                  : "bg-brass-soft text-brass"
            }`}
          >
            {project.partyVisibilityMode === "CONNECTED"
              ? "Connected"
              : project.partyVisibilityMode === "PM_MEDIATED"
                ? "PM-Mediated"
                : "Blind"}
          </span>
        </button>

        <button
          id="tab-matching"
          role="tab"
          aria-selected={activeTab === "matching"}
          type="button"
          onClick={() => setActiveTab("matching")}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "matching"
              ? "bg-pine text-white shadow-xs"
              : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>Service Matching</span>
          <span
            className={`font-mono text-xs px-1.5 py-0.5 rounded ${
              activeTab === "matching" ? "bg-white/20 text-white" : "bg-subtle text-ink-secondary"
            }`}
          >
            {project.requirements.length}
          </span>
        </button>

        <button
          id="tab-bids"
          role="tab"
          aria-selected={activeTab === "bids"}
          type="button"
          onClick={() => setActiveTab("bids")}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "bids"
              ? "bg-pine text-white shadow-xs"
              : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
          }`}
        >
          <Scale className="w-4 h-4" />
          <span>Bids</span>
          <span
            className={`font-mono text-xs px-1.5 py-0.5 rounded ${
              activeTab === "bids"
                ? "bg-white/20 text-white"
                : totalBids > 0
                  ? "bg-brass-soft text-brass"
                  : "bg-subtle text-ink-secondary"
            }`}
          >
            {totalBids}
          </span>
        </button>

        <button
          id="tab-closing"
          role="tab"
          aria-selected={activeTab === "closing"}
          type="button"
          onClick={() => setActiveTab("closing")}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "closing"
              ? "bg-pine text-white shadow-xs"
              : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Consultants & Progress</span>
          <span
            className={`font-mono text-xs px-1.5 py-0.5 rounded ${
              activeTab === "closing" ? "bg-white/20 text-white" : "bg-pine-soft text-pine"
            }`}
          >
            {awardedCount}/{project.requirements.length} · {completedMilestones}/{project.milestones.length}
          </span>
        </button>

        <div className="ml-auto hidden xl:flex items-center gap-2 text-xs text-ink-muted">
          <Shield className="w-3.5 h-3.5 text-pine" />
          <span>
            {project.propertyManagerName
              ? `PM: ${project.propertyManagerContact || project.propertyManagerName}`
              : `Owner: ${project.sponsorName}`}
          </span>
        </div>
      </div>

      {/* Active Tab Content */}
      <div>
        {activeTab === "stats" && (
          <ProjectStatisticsTab project={project} onRefresh={refreshProject} />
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
