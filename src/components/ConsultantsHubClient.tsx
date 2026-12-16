"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FolderLock,
  Mail,
  Search,
  UserCheck,
  Users,
} from "lucide-react";
import {
  PHASE_LABELS,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LIST,
  formatDate,
  type MilestonePhase,
  type ServiceCategory,
} from "@/lib/constants";
import {
  CONSULTANT_PROGRESS_OPTIONS,
  type ConsultantProgressStatus,
  type ConsultantWorkItem,
} from "@/lib/consultant-playbook";
import { CategoryTag, StatusBadge } from "@/components/ui";

export interface PortfolioConsultantEntry {
  projectId: string;
  projectCode: string;
  projectName: string;
  projectCity: string;
  projectRegion: string;
  projectStatus: string;
  item: ConsultantWorkItem;
}

interface ConsultantsHubClientProps {
  initialEntries: PortfolioConsultantEntry[];
  projects: { id: string; name: string; status: string; city: string; region: string }[];
}

const PHASE_LIST: MilestonePhase[] = [
  "ENTITLEMENTS_PLANNING",
  "VALUATION_TECHNICAL",
  "FINANCING",
  "LEGAL_TITLE",
  "CLOSING",
];

export function ConsultantsHubClient({
  initialEntries,
  projects,
}: ConsultantsHubClientProps) {
  const [entries, setEntries] = useState<PortfolioConsultantEntry[]>(initialEntries);
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [phaseFilter, setPhaseFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleProgressChange(reqId: string, nextStatus: ConsultantProgressStatus) {
    setBusyId(reqId);
    try {
      const res = await fetch(`/api/requirements/${reqId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consultantProgress: nextStatus }),
      });
      if (res.ok) {
        setEntries((prev) =>
          prev.map((e) =>
            e.item.requirementId === reqId
              ? { ...e, item: { ...e.item, consultantProgress: nextStatus } }
              : e
          )
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  const stats = useMemo(() => {
    const engaged = entries.filter(
      (e) =>
        e.item.assignmentSource === "ARCHEON_AWARDED" ||
        e.item.assignmentSource === "EXTERNAL_ASSIGNED"
    ).length;
    const needsInputs = entries.filter(
      (e) =>
        e.item.consultantProgress !== "COMPLETED" &&
        (e.item.consultantProgress === "WAITING_ON_INPUTS" ||
          e.item.missingOrPendingFiles.length > 0 ||
          e.item.restrictedFiles.length > 0 ||
          e.item.openPeerRequests.length > 0)
    ).length;
    const unassigned = entries.filter(
      (e) =>
        e.item.assignmentSource === "UNASSIGNED" ||
        e.item.assignmentSource === "SOURCING"
    ).length;
    const completed = entries.filter(
      (e) => e.item.consultantProgress === "COMPLETED"
    ).length;
    return { engaged, needsInputs, unassigned, completed };
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (projectFilter !== "ALL" && e.projectId !== projectFilter) return false;
      if (roleFilter !== "ALL" && e.item.category !== roleFilter) return false;
      if (phaseFilter !== "ALL" && e.item.phase !== phaseFilter) return false;
      if (statusFilter === "NEEDS_INPUTS") {
        const hasMissing =
          e.item.consultantProgress === "WAITING_ON_INPUTS" ||
          e.item.missingOrPendingFiles.length > 0 ||
          e.item.restrictedFiles.length > 0 ||
          e.item.openPeerRequests.length > 0;
        if (!hasMissing || e.item.consultantProgress === "COMPLETED") return false;
      } else if (statusFilter === "UNASSIGNED") {
        if (
          e.item.assignmentSource !== "UNASSIGNED" &&
          e.item.assignmentSource !== "SOURCING"
        ) {
          return false;
        }
      } else if (statusFilter === "ACTIVE") {
        if (
          e.item.consultantProgress !== "IN_PROGRESS" &&
          e.item.consultantProgress !== "IN_REVIEW"
        ) {
          return false;
        }
      } else if (statusFilter === "COMPLETED") {
        if (e.item.consultantProgress !== "COMPLETED") return false;
      }

      if (q) {
        const hay = [
          e.projectName,
          e.projectCity,
          e.item.roleLabel,
          e.item.firmName ?? "",
          e.item.contactName ?? "",
          e.item.title,
          ...e.item.deliverables,
          e.item.neededInputsNote ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, projectFilter, roleFilter, phaseFilter, statusFilter, query]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-medium flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            Portfolio Consultant Management
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink leading-tight">
            Consultants, Deliverables &amp; Needed Inputs
          </h1>
          <p className="text-sm text-ink-secondary max-w-2xl">
            Track who each consultant is across all projects, where each project stands, where
            every specialist is needed, their deliverables, and what files or approvals are still
            needed for them to finish.
          </p>
        </div>

        <Link
          href="/marketplace"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover shadow-xs shrink-0 self-start md:self-auto"
        >
          Find Consultants in Marketplace
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </section>

      {/* Portfolio KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setStatusFilter("ALL")}
          className={`arch-card rounded-xl p-4 text-left transition-colors ${
            statusFilter === "ALL" ? "border-pine ring-1 ring-pine" : "hover:border-border-strong"
          }`}
        >
          <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            Engaged Consultants
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-ink tabular-nums">
            {stats.engaged}
            <span className="text-sm font-normal text-ink-muted"> / {entries.length}</span>
          </p>
          <p className="text-xs text-ink-secondary mt-0.5">
            Across {projects.length} active {projects.length === 1 ? "project" : "projects"}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === "NEEDS_INPUTS" ? "ALL" : "NEEDS_INPUTS")
          }
          className={`arch-card rounded-xl p-4 text-left transition-colors ${
            statusFilter === "NEEDS_INPUTS"
              ? "border-brass ring-1 ring-brass"
              : "hover:border-border-strong"
          }`}
        >
          <p className="text-[11px] font-mono uppercase tracking-wider text-brass">
            Waiting on Inputs
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-brass tabular-nums">
            {stats.needsInputs}
          </p>
          <p className="text-xs text-ink-secondary mt-0.5">
            Missing files, approvals, or peer items
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === "UNASSIGNED" ? "ALL" : "UNASSIGNED")
          }
          className={`arch-card rounded-xl p-4 text-left transition-colors ${
            statusFilter === "UNASSIGNED"
              ? "border-pine ring-1 ring-pine"
              : "hover:border-border-strong"
          }`}
        >
          <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            Roles Still to Engage
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-ink tabular-nums">
            {stats.unassigned}
          </p>
          <p className="text-xs text-ink-secondary mt-0.5">
            Open mandates or active RFP bids
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === "COMPLETED" ? "ALL" : "COMPLETED")
          }
          className={`arch-card rounded-xl p-4 text-left transition-colors ${
            statusFilter === "COMPLETED"
              ? "border-pine ring-1 ring-pine"
              : "hover:border-border-strong"
          }`}
        >
          <p className="text-[11px] font-mono uppercase tracking-wider text-pine">
            Mandates Completed
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-pine tabular-nums">
            {stats.completed}
          </p>
          <p className="text-xs text-ink-secondary mt-0.5">Deliverables signed off</p>
        </button>
      </section>

      {/* Filter Bar */}
      <section className="arch-card rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search firm, contact, deliverable..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
          />
        </div>

        <select
          aria-label="Filter by Project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
        >
          <option value="ALL">All Projects ({projects.length})</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.status})
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Consultant Role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
        >
          <option value="ALL">All Consultant Roles (26)</option>
          {SERVICE_CATEGORY_LIST.map((c) => (
            <option key={c.value} value={c.value}>
              {c.shortLabel}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Project Phase"
          value={phaseFilter}
          onChange={(e) => setPhaseFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
        >
          <option value="ALL">All Project Phases</option>
          {PHASE_LIST.map((ph) => (
            <option key={ph} value={ph}>
              {PHASE_LABELS[ph]}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Consultant Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
        >
          <option value="ALL">All Statuses</option>
          <option value="NEEDS_INPUTS">Waiting on Inputs</option>
          <option value="ACTIVE">In Progress / Review</option>
          <option value="UNASSIGNED">Not Yet Engaged</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </section>

      {/* Master Consultant Roster */}
      <section className="space-y-3">
        {filtered.length === 0 ? (
          <div className="arch-card rounded-xl p-10 text-center text-sm text-ink-secondary">
            No consultants match your current filters.
          </div>
        ) : (
          filtered.map(({ projectId, projectName, projectCity, projectRegion, projectStatus, item }) => {
            const missingCount =
              item.missingOrPendingFiles.length + item.restrictedFiles.length;

            return (
              <article
                key={item.requirementId}
                className="arch-card rounded-xl p-5 space-y-4"
              >
                {/* Top Row: Who + Project + Status */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CategoryTag category={item.category} />
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-subtle text-ink-secondary">
                        {item.phaseLabel}
                      </span>
                      <Link
                        href={`/projects/${projectId}?tab=consultants`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-pine hover:underline"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        {projectName} ({projectCity}, {projectRegion})
                      </Link>
                      <StatusBadge status={projectStatus} showDot={false} />
                    </div>

                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <h2 className="text-base font-semibold text-ink">
                        {item.firmName || `${item.roleLabel} — Not Yet Assigned`}
                      </h2>
                      {item.contactName && (
                        <span className="text-xs text-ink-secondary">
                          Lead: <strong className="font-medium text-ink">{item.contactName}</strong>
                        </span>
                      )}
                      {item.feeSummary && (
                        <span className="text-xs font-mono text-ink-muted">
                          · {item.feeSummary}
                        </span>
                      )}
                      {item.dueDate && (
                        <span className="text-xs text-ink-muted inline-flex items-center gap-1">
                          · <Calendar className="w-3 h-3" /> Due {formatDate(item.dueDate)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label={`Progress for ${item.roleLabel} on ${projectName}`}
                      disabled={busyId === item.requirementId}
                      value={item.consultantProgress}
                      onChange={(e) =>
                        handleProgressChange(
                          item.requirementId,
                          e.target.value as ConsultantProgressStatus
                        )
                      }
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border focus:outline-none focus:border-pine ${
                        item.consultantProgress === "COMPLETED"
                          ? "bg-pine-soft text-pine border-[#c3dad2]"
                          : item.consultantProgress === "WAITING_ON_INPUTS"
                            ? "bg-brass-soft text-brass border-[#e4d3b3]"
                            : "bg-canvas text-ink border-hairline"
                      }`}
                    >
                      {CONSULTANT_PROGRESS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    {item.contactEmail && (
                      <a
                        href={`mailto:${item.contactEmail}`}
                        className="p-2 rounded-md border border-hairline text-ink-secondary hover:text-pine hover:border-pine"
                        title={`Email ${item.contactEmail}`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                      </a>
                    )}

                    <Link
                      href={`/projects/${projectId}?tab=consultants`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-subtle text-ink hover:bg-muted transition-colors"
                    >
                      Manage
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>

                {/* 3-Column Strip: Where Needed | Deliverables | What's Needed to Complete */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-hairline text-xs">
                  <div className="p-3 rounded-lg bg-canvas border border-hairline space-y-1.5">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
                      Where Needed
                    </p>
                    <p className="text-ink leading-snug">{item.whenNeeded}</p>
                    {item.downstreamRoles.length > 0 && (
                      <p className="text-[11px] text-pine">
                        Feeds:{" "}
                        {item.downstreamRoles
                          .map((r) => SERVICE_CATEGORIES[r as ServiceCategory]?.shortLabel ?? r)
                          .join(", ")}
                      </p>
                    )}
                  </div>

                  <div className="p-3 rounded-lg bg-canvas border border-hairline space-y-1.5">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted font-semibold flex items-center justify-between">
                      <span>Deliverables</span>
                      {item.linkedMilestones.length > 0 && (
                        <span className="text-pine">
                          {item.completedMilestones}/{item.linkedMilestones.length} milestones
                        </span>
                      )}
                    </p>
                    <ul className="space-y-1">
                      {item.deliverables.slice(0, 3).map((d) => (
                        <li
                          key={d}
                          className="text-ink-secondary flex items-start gap-1.5 leading-snug"
                        >
                          <ClipboardCheck className="w-3 h-3 text-pine shrink-0 mt-0.5" />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3 rounded-lg bg-canvas border border-hairline space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
                        Needed to Complete Work
                      </p>
                      <Link
                        href={`/projects/${projectId}?tab=dataroom`}
                        className="text-[11px] font-medium text-pine hover:underline"
                      >
                        Open Vault →
                      </Link>
                    </div>

                    {item.neededInputsNote && (
                      <p className="text-[11px] text-brass font-medium leading-snug">
                        • {item.neededInputsNote}
                      </p>
                    )}

                    <div className="flex items-center gap-1.5 text-[11px]">
                      {missingCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-brass font-medium">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          Missing {missingCount} file{missingCount === 1 ? "" : "s"}:{" "}
                          {[...item.missingOrPendingFiles, ...item.restrictedFiles]
                            .slice(0, 3)
                            .map((f) => f.meta.shortLabel)
                            .join(", ")}
                          {missingCount > 3 ? ` +${missingCount - 3} more` : ""}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-pine font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          All {item.fileChecklist.length} suggested files shared
                        </span>
                      )}
                    </div>

                    {item.assignmentSource === "UNASSIGNED" ||
                    item.assignmentSource === "SOURCING" ? (
                      <Link
                        href={`/projects/${projectId}?tab=matching`}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline pt-0.5"
                      >
                        <UserCheck className="w-3 h-3" />
                        Engage / Invite consultant →
                      </Link>
                    ) : item.openPeerRequests.length > 0 ? (
                      <p className="text-[11px] text-ink-secondary truncate">
                        <FolderLock className="w-3 h-3 inline mr-1 text-brass" />
                        Open request: {item.openPeerRequests[0].subject}
                      </p>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
