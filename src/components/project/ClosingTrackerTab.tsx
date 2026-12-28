"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Compass,
  Edit3,
  FolderLock,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  Send,
  Share2,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from "lucide-react";
import {
  PHASE_LABELS,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LIST,
  daysUntil,
  formatCurrency,
  formatDate,
  parseJsonArray,
  type MilestonePhase,
  type ServiceCategory,
} from "@/lib/constants";
import {
  CONSULTANT_PLAYBOOK,
  CONSULTANT_PROGRESS_OPTIONS,
  buildConsultantWorkItem,
  type ConsultantProgressStatus,
  type ConsultantWorkItem,
} from "@/lib/consultant-playbook";
import type { DocumentType } from "@/lib/information-exchange";
import { CategoryTag, StatusBadge } from "@/components/ui";
import { ClosingConditionsPanel } from "./ClosingConditionsPanel";
import { PrePostCloseWorkflowPanel } from "./PrePostCloseWorkflowPanel";
import type { ExternalPackagePrefill } from "./ExternalSharePackagesPanel";
import type { SerializedProject } from "./types";

interface ClosingTrackerTabProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
  onStageChange?: (newStatus: string) => Promise<void>;
  onOpenDataRoom?: (opts: {
    category: ServiceCategory;
    docType?: DocumentType;
    editDocId?: string;
  }) => void;
  onOpenMatchingForRequirement?: (requirementId: string) => void;
  onSendExternalPackage?: (prefill: ExternalPackagePrefill) => void;
}

const MILESTONE_STATUSES = [
  "PENDING",
  "IN_PROGRESS",
  "IN_REVIEW",
  "COMPLETED",
  "BLOCKED",
] as const;

const PHASE_ORDER: MilestonePhase[] = [
  "ENTITLEMENTS_PLANNING",
  "VALUATION_TECHNICAL",
  "FINANCING",
  "LEGAL_TITLE",
  "CLOSING",
];

const PROJECT_STAGE_STEPS = [
  { key: "SOURCING", label: "Sourcing Consultants", short: "Sourcing" },
  { key: "DILIGENCE", label: "Active Diligence", short: "Diligence" },
  { key: "CLOSING", label: "Closing & Funding", short: "Closing" },
  { key: "CLOSED", label: "Closed / Operating", short: "Closed" },
] as const;

export function ClosingTrackerTab({
  project,
  onRefresh,
  onStageChange,
  onOpenDataRoom,
  onOpenMatchingForRequirement,
  onSendExternalPackage,
}: ClosingTrackerTabProps) {
  const [phaseFilter, setPhaseFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [expandedReqIds, setExpandedReqIds] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Add Consultant to Project form
  const [showAddConsultant, setShowAddConsultant] = useState(false);
  const [newCat, setNewCat] = useState<ServiceCategory>("PLANNER");
  const [newRoleTitle, setNewRoleTitle] = useState("");
  const [newFirm, setNewFirm] = useState("");
  const [newContact, setNewContact] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newBudget, setNewBudget] = useState("");
  const [newDueDate, setNewDueDate] = useState(project.targetCloseDate.split("T")[0]);
  const [newDeliverablesText, setNewDeliverablesText] = useState(
    CONSULTANT_PLAYBOOK.PLANNER.standardDeliverables.join("\n")
  );
  const [newNeededNote, setNewNeededNote] = useState("");
  const [savingConsultant, setSavingConsultant] = useState(false);

  // Inline Edit Consultant (Assign External Firm / Deliverables / Needed Inputs)
  const [editingConsultantId, setEditingConsultantId] = useState<string | null>(null);
  const [editFirm, setEditFirm] = useState("");
  const [editContact, setEditContact] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editDeliverables, setEditDeliverables] = useState("");
  const [editNeededNote, setEditNeededNote] = useState("");
  const [savingEditConsultant, setSavingEditConsultant] = useState(false);

  // Add Milestone form
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [msTitle, setMsTitle] = useState("");
  const [msPhase, setMsPhase] = useState<MilestonePhase>("VALUATION_TECHNICAL");
  const [msOwner, setMsOwner] = useState(project.sponsorName);
  const [msRequirementId, setMsRequirementId] = useState<string>("");
  const [msDueDate, setMsDueDate] = useState(project.targetCloseDate.split("T")[0]);
  const [msNotes, setMsNotes] = useState("");
  const [savingMs, setSavingMs] = useState(false);

  // Deal Room Notes
  const [noteContent, setNoteContent] = useState("");
  const [postingNote, setPostingNote] = useState(false);

  // Build unified Consultant Work Items for EVERY mandate on the project
  const consultants: ConsultantWorkItem[] = useMemo(() => {
    return project.requirements.map((req) =>
      buildConsultantWorkItem({
        requirement: req,
        project: {
          dealType: project.dealType,
          status: project.status,
          defaultFileAccess: project.defaultFileAccess,
          requirements: project.requirements,
          documents: project.documents ?? [],
          milestones: project.milestones ?? [],
          interPartyRequests: project.interPartyRequests ?? [],
        },
      })
    );
  }, [project]);

  const filteredConsultants = useMemo(() => {
    return consultants.filter((c) => {
      if (phaseFilter !== "ALL" && c.phase !== phaseFilter) return false;
      if (statusFilter === "NEEDS_INPUTS") {
        return (
          c.consultantProgress === "WAITING_ON_INPUTS" ||
          c.missingOrPendingFiles.length > 0 ||
          c.restrictedFiles.length > 0 ||
          c.openPeerRequests.length > 0
        );
      }
      if (statusFilter === "UNASSIGNED") {
        return c.assignmentSource === "UNASSIGNED" || c.assignmentSource === "SOURCING";
      }
      if (statusFilter === "ACTIVE") {
        return c.consultantProgress === "IN_PROGRESS" || c.consultantProgress === "IN_REVIEW";
      }
      if (statusFilter === "COMPLETED") {
        return c.consultantProgress === "COMPLETED";
      }
      return true;
    });
  }, [consultants, phaseFilter, statusFilter]);

  // Phase roadmap summary
  const phaseSummaries = useMemo(() => {
    return PHASE_ORDER.map((phase) => {
      const phaseConsultants = consultants.filter((c) => c.phase === phase);
      const phaseMilestones = project.milestones.filter((m) => m.phase === phase);
      const completedMs = phaseMilestones.filter((m) => m.status === "COMPLETED").length;
      const engagedCount = phaseConsultants.filter(
        (c) =>
          c.assignmentSource === "ARCHEON_AWARDED" ||
          c.assignmentSource === "EXTERNAL_ASSIGNED"
      ).length;
      const blockedCount = phaseConsultants.filter((c) => c.needsAttention).length;
      return {
        phase,
        label: PHASE_LABELS[phase],
        consultants: phaseConsultants,
        engagedCount,
        totalMilestones: phaseMilestones.length,
        completedMilestones: completedMs,
        blockedCount,
      };
    }).filter((p) => p.consultants.length > 0 || p.totalMilestones > 0);
  }, [consultants, project.milestones]);

  const engagedCount = consultants.filter(
    (c) =>
      c.assignmentSource === "ARCHEON_AWARDED" ||
      c.assignmentSource === "EXTERNAL_ASSIGNED"
  ).length;
  const completedConsultants = consultants.filter(
    (c) => c.consultantProgress === "COMPLETED"
  ).length;
  const needsInputsCount = consultants.filter(
    (c) =>
      c.consultantProgress !== "COMPLETED" &&
      (c.missingOrPendingFiles.length > 0 ||
        c.restrictedFiles.length > 0 ||
        c.openPeerRequests.length > 0)
  ).length;
  const completedMilestones = project.milestones.filter((m) => m.status === "COMPLETED").length;
  const totalMilestones = project.milestones.length;
  const totalReqs = consultants.length;
  const readiness =
    totalReqs + totalMilestones > 0
      ? Math.round(
          ((engagedCount * 0.5 + completedConsultants * 0.5 + completedMilestones) /
            (totalReqs + totalMilestones)) *
            100
        )
      : 0;
  const daysLeft = daysUntil(project.targetCloseDate);
  const currentStageIdx = Math.max(
    0,
    PROJECT_STAGE_STEPS.findIndex((s) => s.key === project.status)
  );

  const committedFees = project.requirements.reduce((sum, req) => {
    const win = req.bids.find((b) => b.id === req.awardedBidId || b.status === "AWARDED");
    if (win?.feeAmount) return sum + win.feeAmount;
    if (req.assignedFirmName && req.targetBudget) return sum + req.targetBudget;
    return sum;
  }, 0);

  function isExpanded(reqId: string, index: number): boolean {
    if (expandedReqIds[reqId] !== undefined) return expandedReqIds[reqId];
    return index < 3; // Expand first 3 by default so owner sees immediate consultant clarity without clutter
  }

  function toggleExpanded(reqId: string, currentlyOpen: boolean) {
    setExpandedReqIds((prev) => ({ ...prev, [reqId]: !currentlyOpen }));
  }

  function handleSelectNewCat(cat: ServiceCategory) {
    setNewCat(cat);
    const pb = CONSULTANT_PLAYBOOK[cat];
    if (pb) {
      setNewDeliverablesText(pb.standardDeliverables.join("\n"));
    }
  }

  async function handleAddConsultant(e: React.FormEvent) {
    e.preventDefault();
    setSavingConsultant(true);
    try {
      const catMeta = SERVICE_CATEGORIES[newCat];
      const deliverables = newDeliverablesText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch(`/api/projects/${project.id}/requirements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: newCat,
          title: newRoleTitle.trim() || `${catMeta.shortLabel} Mandate`,
          priority: "REQUIRED",
          scopeSummary: catMeta.description,
          targetBudget: newBudget ? Number(newBudget) : null,
          dueDate: newDueDate || undefined,
          assignedFirmName: newFirm.trim() || null,
          assignedContactName: newContact.trim() || null,
          assignedContactEmail: newEmail.trim() || null,
          assignedDeliverables: deliverables,
          neededInputsNote: newNeededNote.trim() || null,
        }),
      });
      if (res.ok) {
        setShowAddConsultant(false);
        setNewRoleTitle("");
        setNewFirm("");
        setNewContact("");
        setNewEmail("");
        setNewBudget("");
        setNewNeededNote("");
        await onRefresh();
      }
    } finally {
      setSavingConsultant(false);
    }
  }

  function startEditConsultant(item: ConsultantWorkItem) {
    setEditingConsultantId(item.requirementId);
    setEditFirm(item.firmName ?? "");
    setEditContact(item.contactName ?? "");
    setEditEmail(item.contactEmail ?? "");
    setEditDeliverables(item.deliverables.join("\n"));
    setEditNeededNote(item.neededInputsNote ?? "");
  }

  async function handleSaveConsultantEdit(reqId: string) {
    setSavingEditConsultant(true);
    try {
      const deliverables = editDeliverables
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch(`/api/requirements/${reqId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignedFirmName: editFirm.trim() || null,
          assignedContactName: editContact.trim() || null,
          assignedContactEmail: editEmail.trim() || null,
          assignedDeliverables: deliverables,
          neededInputsNote: editNeededNote.trim() || null,
        }),
      });
      if (res.ok) {
        setEditingConsultantId(null);
        await onRefresh();
      }
    } finally {
      setSavingEditConsultant(false);
    }
  }

  async function updateConsultantProgress(reqId: string, progress: ConsultantProgressStatus) {
    setBusyId(reqId);
    try {
      await fetch(`/api/requirements/${reqId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consultantProgress: progress }),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function quickShareFileForConsultant(docId: string, category: ServiceCategory) {
    const doc = (project.documents ?? []).find((d) => d.id === docId);
    if (!doc) return;
    setBusyId(docId);
    try {
      const existingCats = parseJsonArray(doc.relevantCategories);
      const nextCats = existingCats.includes(category)
        ? existingCats
        : [...existingCats, category];
      const nextScope =
        doc.accessScope === "OWNER_ONLY" || doc.accessScope === "OWNER_AND_PM"
          ? "DISCIPLINE_SCOPED"
          : doc.accessScope || "DISCIPLINE_SCOPED";

      await fetch(`/api/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relevantCategories: nextCats,
          accessScope: nextScope,
          shareWithInvited: true,
        }),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function updateMilestoneStatus(id: string, status: string) {
    setBusyId(id);
    try {
      await fetch(`/api/milestones/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function deleteMilestone(id: string) {
    setBusyId(id);
    try {
      await fetch(`/api/milestones/${id}`, { method: "DELETE" });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  function openAddMilestoneForConsultant(item: ConsultantWorkItem) {
    setMsPhase(item.phase);
    setMsOwner(item.firmName || item.roleLabel);
    setMsRequirementId(item.requirementId);
    setMsDueDate(
      item.dueDate ? item.dueDate.split("T")[0] : project.targetCloseDate.split("T")[0]
    );
    setMsTitle("");
    setMsNotes("");
    setShowAddMilestone(true);
  }

  async function handleAddMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!msTitle.trim()) return;
    setSavingMs(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/milestones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: msTitle.trim(),
          phase: msPhase,
          ownerName: msOwner.trim() || project.sponsorName,
          dueDate: msDueDate,
          notes: msNotes.trim() || undefined,
          requirementId: msRequirementId || undefined,
        }),
      });
      if (res.ok) {
        setMsTitle("");
        setMsNotes("");
        setMsRequirementId("");
        setShowAddMilestone(false);
        await onRefresh();
      }
    } finally {
      setSavingMs(false);
    }
  }

  async function handlePostNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteContent.trim()) return;
    setPostingNote(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorName: project.sponsorContact,
          authorRole: "SPONSOR",
          content: noteContent.trim(),
        }),
      });
      if (res.ok) {
        setNoteContent("");
        await onRefresh();
      }
    } finally {
      setPostingNote(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Pre-Close & Post-Close Deal Lifecycle Workflow (tailored to Existing vs Value-Add vs New Build + Land) */}
      <PrePostCloseWorkflowPanel project={project} onRefresh={onRefresh} />

      {/* Closing Conditions Precedent (CP), Reliance Letters & Document Shelf-Life */}
      <ClosingConditionsPanel project={project} onRefresh={onRefresh} />

      {/* 1. WHERE YOU ARE WITH THE PROJECT: Stage Stepper + Phase Roadmap */}
      <section className="arch-card rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-medium">
              Consultant Management & Project Progress
            </p>
            <h2 className="text-lg font-semibold text-ink">
              Where the project stands & where each consultant is needed
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-ink-muted block text-[10px] uppercase">Progress</span>
              <span className="font-mono font-semibold text-ink">{readiness}% complete</span>
            </div>
            <div className="border-l border-hairline pl-4">
              <span className="text-ink-muted block text-[10px] uppercase">Consultants</span>
              <span className="font-mono font-semibold text-ink">
                {engagedCount}/{totalReqs} engaged
              </span>
            </div>
            <div className="border-l border-hairline pl-4">
              <span className="text-ink-muted block text-[10px] uppercase">Waiting on Inputs</span>
              <span
                className={`font-mono font-semibold ${
                  needsInputsCount > 0 ? "text-brass" : "text-pine"
                }`}
              >
                {needsInputsCount} {needsInputsCount === 1 ? "consultant" : "consultants"}
              </span>
            </div>
            <div className="border-l border-hairline pl-4">
              <span className="text-ink-muted block text-[10px] uppercase">Target Close</span>
              <span className="font-mono font-semibold text-ink">
                {formatDate(project.targetCloseDate)}{" "}
                <span className="text-pine">({daysLeft > 0 ? `${daysLeft}d` : "Now"})</span>
              </span>
            </div>
            <div className="border-l border-hairline pl-4">
              <span className="text-ink-muted block text-[10px] uppercase">Committed Fees</span>
              <span className="font-mono font-semibold text-ink">
                {formatCurrency(committedFees, "CAD")}
              </span>
            </div>
          </div>
        </div>

        {/* 4-Stage Project Progress Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PROJECT_STAGE_STEPS.map((step, idx) => {
            const isCurrent = idx === currentStageIdx;
            const isDone = idx < currentStageIdx;
            return (
              <button
                key={step.key}
                type="button"
                onClick={() => onStageChange?.(step.key)}
                className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                  isCurrent
                    ? "bg-pine text-white border-pine shadow-xs"
                    : isDone
                      ? "bg-pine-soft/70 text-pine border-[#c3dad2] hover:bg-pine-soft"
                      : "bg-canvas text-ink-secondary border-hairline hover:border-border-strong"
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono uppercase">
                  <span>Stage {idx + 1}</span>
                  {isDone && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {isCurrent && <span className="px-1.5 py-0.5 rounded bg-white/20">Current</span>}
                </div>
                <p className="text-xs font-semibold mt-0.5 truncate">{step.label}</p>
              </button>
            );
          })}
        </div>

        {/* Phase-by-Phase Roadmap: Where Each Consultant Is Needed */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink-secondary">
              Project Phases — click a phase to filter consultants needed at that stage:
            </span>
            {phaseFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => setPhaseFilter("ALL")}
                className="text-[11px] font-medium text-pine hover:underline"
              >
                Show all phases
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {phaseSummaries.map((ps) => {
              const active = phaseFilter === ps.phase;
              return (
                <button
                  key={ps.phase}
                  type="button"
                  onClick={() => setPhaseFilter(active ? "ALL" : ps.phase)}
                  className={`text-left p-3 rounded-lg border transition-colors space-y-2 ${
                    active
                      ? "bg-surface border-pine ring-1 ring-pine shadow-xs"
                      : "bg-canvas border-hairline hover:border-border-strong"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-ink truncate">
                      {ps.label}
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-subtle text-ink-secondary shrink-0">
                      {ps.engagedCount}/{ps.consultants.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {ps.consultants.map((c) => (
                      <span
                        key={c.requirementId}
                        className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                          c.consultantProgress === "COMPLETED"
                            ? "bg-pine text-white"
                            : c.assignmentSource === "ARCHEON_AWARDED" ||
                                c.assignmentSource === "EXTERNAL_ASSIGNED"
                              ? "bg-pine-soft text-pine"
                              : "bg-surface text-ink-muted border border-hairline"
                        }`}
                      >
                        {c.roleLabel}
                      </span>
                    ))}
                  </div>
                  {ps.totalMilestones > 0 && (
                    <p className="text-[10px] text-ink-muted font-mono">
                      Milestones: {ps.completedMilestones}/{ps.totalMilestones} done
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. CONSULTANT MANAGEMENT ROSTER */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-ink flex items-center gap-2">
              <Users className="w-4 h-4 text-pine" />
              Project Consultants ({filteredConsultants.length})
            </h3>
            <div className="flex flex-wrap items-center gap-1 ml-1">
              {[
                { key: "ALL", label: "All" },
                { key: "NEEDS_INPUTS", label: "Needs Inputs" },
                { key: "ACTIVE", label: "In Progress" },
                { key: "UNASSIGNED", label: "Not Engaged" },
                { key: "COMPLETED", label: "Completed" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    statusFilter === tab.key
                      ? "bg-pine text-white"
                      : "bg-surface border border-hairline text-ink-secondary hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            id="add-consultant-btn"
            onClick={() => setShowAddConsultant((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover shadow-xs shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Consultant to Project
          </button>
        </div>

        {/* Add Consultant Form (supports both existing external firms & open roles to source) */}
        {showAddConsultant && (
          <form
            onSubmit={handleAddConsultant}
            className="arch-card rounded-xl p-5 space-y-4 bg-surface"
          >
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-semibold text-ink">
                  Add Consultant / Advisory Role to Project
                </h4>
                <p className="text-xs text-ink-muted">
                  Enter an existing consultant you already work with, or leave Firm blank to source matched Canadian providers on Archeon.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddConsultant(false)}
                className="text-xs text-ink-muted hover:text-ink"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Consultant Role
                </label>
                <select
                  value={newCat}
                  onChange={(e) => handleSelectNewCat(e.target.value as ServiceCategory)}
                  className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                >
                  {SERVICE_CATEGORY_LIST.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.shortLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Mandate Title (optional)
                </label>
                <input
                  value={newRoleTitle}
                  onChange={(e) => setNewRoleTitle(e.target.value)}
                  placeholder={`e.g., ${SERVICE_CATEGORIES[newCat].shortLabel} Scope`}
                  className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Target Due Date
                </label>
                <input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Existing Firm Name (optional)
                </label>
                <input
                  value={newFirm}
                  onChange={(e) => setNewFirm(e.target.value)}
                  placeholder="Leave blank to source on Archeon"
                  className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Lead Contact Name (optional)
                </label>
                <input
                  value={newContact}
                  onChange={(e) => setNewContact(e.target.value)}
                  placeholder="e.g., Sarah Chen, P.Eng."
                  className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Contact Email & Est. Budget (CAD)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="email@firm.ca"
                    className="w-full px-2.5 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                  />
                  <input
                    type="number"
                    value={newBudget}
                    onChange={(e) => setNewBudget(e.target.value)}
                    placeholder="Fee CAD"
                    className="w-full px-2.5 py-2 text-xs font-mono rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Expected Deliverables (one per line)
                </label>
                <textarea
                  rows={3}
                  value={newDeliverablesText}
                  onChange={(e) => setNewDeliverablesText(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  What&apos;s Needed for Them to Complete Work
                </label>
                <textarea
                  rows={3}
                  value={newNeededNote}
                  onChange={(e) => setNewNeededNote(e.target.value)}
                  placeholder="e.g., Needs updated CAD floor plans and site access booked for Tuesday..."
                  className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-hairline">
              <button
                type="button"
                onClick={() => setShowAddConsultant(false)}
                className="px-3 py-1.5 text-xs text-ink-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingConsultant}
                className="px-4 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
              >
                {savingConsultant ? "Adding..." : "Save Consultant to Project"}
              </button>
            </div>
          </form>
        )}

        {/* Consultant Cards */}
        <div className="space-y-3">
          {filteredConsultants.length === 0 ? (
            <div className="arch-card rounded-xl p-8 text-center text-sm text-ink-secondary">
              No consultants match this filter. Clear filters or add a consultant above.
            </div>
          ) : (
            filteredConsultants.map((item, idx) => {
              const open = isExpanded(item.requirementId, idx);
              const isEditingThis = editingConsultantId === item.requirementId;
              const missingCount =
                item.missingOrPendingFiles.length + item.restrictedFiles.length;

              return (
                <article
                  key={item.requirementId}
                  className={`arch-card rounded-xl overflow-hidden transition-colors ${
                    item.consultantProgress === "COMPLETED"
                      ? "border-[#c3dad2]"
                      : item.needsAttention
                        ? "border-[#e4d3b3]"
                        : ""
                  }`}
                >
                  {/* Summary Header Bar */}
                  <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <CategoryTag category={item.category} />
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-subtle text-ink-secondary">
                          {item.phaseLabel}
                        </span>
                        {item.assignmentSource === "ARCHEON_AWARDED" && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-pine-soft text-pine">
                            <UserCheck className="w-3 h-3" />
                            Awarded on Archeon
                          </span>
                        )}
                        {item.assignmentSource === "EXTERNAL_ASSIGNED" && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-pine-soft text-pine">
                            <UserCheck className="w-3 h-3" />
                            Assigned Consultant
                          </span>
                        )}
                        {(item.assignmentSource === "UNASSIGNED" ||
                          item.assignmentSource === "SOURCING") && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-brass-soft text-brass">
                            <AlertCircle className="w-3 h-3" />
                            {item.bidsCount > 0
                              ? `${item.bidsCount} bid${item.bidsCount === 1 ? "" : "s"} to review`
                              : item.invitationsCount > 0
                                ? `${item.invitationsCount} invited`
                                : "Needs engagement"}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                        <h4 className="text-base font-semibold text-ink">
                          {item.firmName || `${item.roleLabel} — Not Yet Assigned`}
                        </h4>
                        {item.contactName && (
                          <span className="text-xs text-ink-secondary">
                            Lead: <strong className="font-medium text-ink">{item.contactName}</strong>
                          </span>
                        )}
                        {item.feeSummary && (
                          <span className="text-xs font-mono text-ink-secondary">
                            · {item.feeSummary}
                          </span>
                        )}
                      </div>

                      {/* Scannable Meta Line */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1 text-ink font-medium">
                          <ClipboardCheck className="w-3.5 h-3.5 text-pine" />
                          Next Milestone: {item.nextMilestonePlan.milestoneTitle}
                        </span>
                        {(() => {
                          const stepFiles = item.nextMilestonePlan.ownerRequiredFiles;
                          const stepShared = stepFiles.filter((f) => f.state === "SHARED").length;
                          const stepMissing = stepFiles.length - stepShared;
                          return (
                            <span
                              className={`inline-flex items-center gap-1 font-medium ${
                                stepMissing > 0 ? "text-brass" : "text-pine"
                              }`}
                            >
                              <FolderLock className="w-3.5 h-3.5" />
                              Owner files: {stepShared}/{stepFiles.length}
                              {stepMissing > 0 ? ` (${stepMissing} needed)` : " ✓"}
                            </span>
                          );
                        })()}
                        {item.nextMilestonePlan.milestoneDueDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            Due {formatDate(item.nextMilestonePlan.milestoneDueDate)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right Controls: Progress Dropdown, Email, Expand */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label={`Work progress for ${item.roleLabel}`}
                        disabled={busyId === item.requirementId}
                        value={item.consultantProgress}
                        onChange={(e) =>
                          updateConsultantProgress(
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
                          className="p-2 rounded-md border border-hairline text-ink-secondary hover:text-pine hover:border-pine transition-colors"
                          title={`Email ${item.contactEmail}`}
                        >
                          <Mail className="w-3.5 h-3.5" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleExpanded(item.requirementId, open)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-subtle text-ink hover:bg-muted transition-colors"
                      >
                        <span>{open ? "Hide" : "Manage"}</span>
                        {open ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Next-Milestone Two-Sided Management Body */}
                  {open && (
                    <div className="border-t border-hairline bg-canvas/55 p-4 sm:p-5 space-y-4">
                      {isEditingThis ? (
                        <div className="p-4 rounded-lg bg-surface border border-hairline space-y-3">
                          <p className="text-xs font-semibold text-ink">
                            Update Consultant Contact, Deliverables &amp; Needed Inputs ({item.roleLabel})
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] text-ink-muted mb-1">
                                Consultant Firm Name
                              </label>
                              <input
                                value={editFirm}
                                onChange={(e) => setEditFirm(e.target.value)}
                                placeholder="e.g., Bousfields Inc."
                                className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-ink-muted mb-1">
                                Lead Contact
                              </label>
                              <input
                                value={editContact}
                                onChange={(e) => setEditContact(e.target.value)}
                                placeholder="e.g., Michael Patel, RPP"
                                className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-ink-muted mb-1">
                                Contact Email
                              </label>
                              <input
                                type="email"
                                value={editEmail}
                                onChange={(e) => setEditEmail(e.target.value)}
                                placeholder="contact@firm.ca"
                                className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] text-ink-muted mb-1">
                                Deliverables (one per line)
                              </label>
                              <textarea
                                rows={3}
                                value={editDeliverables}
                                onChange={(e) => setEditDeliverables(e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-ink-muted mb-1">
                                What&apos;s Needed to Complete Work
                              </label>
                              <textarea
                                rows={3}
                                value={editNeededNote}
                                onChange={(e) => setEditNeededNote(e.target.value)}
                                placeholder="Specific items, site access, or sign-offs needed..."
                                className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingConsultantId(null)}
                              className="px-3 py-1.5 text-xs text-ink-secondary"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingEditConsultant}
                              onClick={() => handleSaveConsultantEdit(item.requirementId)}
                              className="px-3.5 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                            >
                              {savingEditConsultant ? "Saving..." : "Save Details"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3.5">
                          {/* Next Milestone Banner Strip */}
                          <div className="px-3.5 py-2.5 rounded-lg bg-surface border border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-pine-soft text-pine font-semibold shrink-0">
                                Next Milestone · Step {item.nextMilestonePlan.stepNumber} of{" "}
                                {item.nextMilestonePlan.totalSteps}
                              </span>
                              <span className="text-xs font-semibold text-ink truncate">
                                {item.nextMilestonePlan.milestoneTitle}
                              </span>
                              <span className="text-[11px] text-ink-muted hidden md:inline">
                                · {item.whenNeeded}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5 shrink-0 text-[11px]">
                              <button
                                type="button"
                                onClick={() => startEditConsultant(item)}
                                className="inline-flex items-center gap-1 font-medium text-pine hover:underline"
                              >
                                <Edit3 className="w-3 h-3" />
                                {item.firmName ? "Edit / Blocker" : "Assign Firm"}
                              </button>
                              <button
                                type="button"
                                onClick={() => openAddMilestoneForConsultant(item)}
                                className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-pine"
                              >
                                <Plus className="w-3 h-3" />
                                Track Milestone
                              </button>
                              {onSendExternalPackage && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSendExternalPackage({
                                      requirementId: item.requirementId,
                                      recipientRole: item.category,
                                      recipientFirm: item.firmName ?? undefined,
                                      recipientName: item.contactName ?? undefined,
                                      recipientEmail: item.contactEmail ?? undefined,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface border border-pine/40 text-pine font-semibold hover:bg-pine-soft"
                                >
                                  <Send className="w-3 h-3" />
                                  Send External Package
                                </button>
                              )}
                              {!item.firmName && onOpenMatchingForRequirement && (
                                <button
                                  type="button"
                                  onClick={() => onOpenMatchingForRequirement(item.requirementId)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-pine text-white font-semibold hover:bg-pine-hover"
                                >
                                  <Compass className="w-3 h-3" />
                                  Find on Archeon
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Two Equal Columns: PROJECT OWNER vs SERVICE PROVIDER Deliverables & File Uploads */}
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {/* LEFT SECTION: PROJECT OWNER DELIVERABLES & FILES TO UPLOAD */}
                            <div className="p-4 rounded-lg bg-surface border border-hairline space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[10px] font-mono uppercase tracking-wider text-pine font-semibold">
                                  Project Owner Deliverables (To Reach Next Milestone)
                                </span>
                                {(() => {
                                  const files = item.nextMilestonePlan.ownerRequiredFiles;
                                  const customReqs = item.nextMilestonePlan.ownerCustomRequests;
                                  const totalOwner = files.length + customReqs.length;
                                  const readyOwner =
                                    files.filter((f) => f.state === "SHARED").length +
                                    customReqs.filter((c) => c.status !== "REQUESTED").length;
                                  return (
                                    <span
                                      className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                                        readyOwner === totalOwner
                                          ? "bg-pine-soft text-pine"
                                          : "bg-brass-soft text-brass"
                                      }`}
                                    >
                                      {readyOwner}/{totalOwner} ready
                                    </span>
                                  );
                                })()}
                              </div>

                              {/* Owner Action Items */}
                              <ul className="space-y-1.5">
                                {item.nextMilestonePlan.ownerActionItems.map((act) => (
                                  <li
                                    key={act.label}
                                    className="text-xs text-ink-secondary flex items-start gap-1.5 leading-snug"
                                  >
                                    <CheckCircle2
                                      className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                        act.done ? "text-pine" : "text-brass"
                                      }`}
                                    />
                                    <span className={act.done ? "text-ink" : "text-ink font-medium"}>
                                      {act.label}
                                    </span>
                                  </li>
                                ))}
                              </ul>

                              {item.nextMilestonePlan.providerNote && (
                                <div className="p-2.5 rounded-md bg-pine-soft/50 border border-[#c3dad2] text-xs text-ink">
                                  <span className="font-semibold text-pine">
                                    Note from {item.nextMilestonePlan.confirmedByFirm || item.roleLabel}:{" "}
                                  </span>
                                  {item.nextMilestonePlan.providerNote}
                                </div>
                              )}

                              {item.neededInputsNote &&
                                item.neededInputsNote !== item.nextMilestonePlan.providerNote && (
                                  <div className="p-2.5 rounded-md bg-brass-soft/80 border border-[#e4d3b3] text-xs text-ink">
                                    <span className="font-semibold text-brass">Owner blocker: </span>
                                    {item.neededInputsNote}
                                  </div>
                                )}

                              {/* Section 1: Project Owner Files to Upload / Share */}
                              <div className="pt-2 border-t border-hairline/70 space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
                                    Project Owner Files to Upload
                                  </p>
                                  {item.nextMilestonePlan.isProviderConfirmed ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-pine-soft text-pine">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Sent by {item.nextMilestonePlan.confirmedByFirm}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-ink-muted">
                                      Suggested · provider can adjust Needed/Not Needed
                                    </span>
                                  )}
                                </div>
                                {item.nextMilestonePlan.ownerRequiredFiles.length === 0 &&
                                item.nextMilestonePlan.ownerCustomRequests.length === 0 ? (
                                  <p className="text-xs text-pine">
                                    No additional owner file uploads required for this milestone.
                                  </p>
                                ) : (
                                  <div className="flex flex-wrap gap-1.5">
                                    {item.nextMilestonePlan.ownerRequiredFiles.map((fc) => {
                                      if (fc.state === "SHARED") {
                                        return (
                                          <span
                                            key={fc.meta.type}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-pine-soft/80 text-pine border border-[#c3dad2]"
                                          >
                                            <CheckCircle2 className="w-3 h-3" />
                                            {fc.meta.shortLabel}
                                          </span>
                                        );
                                      }
                                      if (fc.state === "RESTRICTED" && fc.docId) {
                                        return (
                                          <button
                                            key={fc.meta.type}
                                            type="button"
                                            disabled={busyId === fc.docId}
                                            onClick={() =>
                                              quickShareFileForConsultant(fc.docId!, item.category)
                                            }
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-brass-soft text-brass border border-[#e4d3b3] hover:bg-[#efe3cd]"
                                          >
                                            <Lock className="w-3 h-3" />
                                            {fc.meta.shortLabel}
                                            <span className="underline font-semibold ml-0.5">
                                              Share
                                            </span>
                                          </button>
                                        );
                                      }
                                      return (
                                        <button
                                          key={fc.meta.type}
                                          type="button"
                                          onClick={() =>
                                            onOpenDataRoom?.({
                                              category: item.category,
                                              docType: fc.meta.type,
                                              editDocId:
                                                fc.state === "REQUESTED" ? fc.docId : undefined,
                                            })
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-canvas text-ink-secondary border border-dashed border-border-strong hover:border-pine hover:text-pine"
                                        >
                                          <Upload className="w-3 h-3 text-brass" />
                                          {fc.meta.shortLabel}
                                          <span className="text-[10px] font-semibold text-pine">
                                            {fc.state === "REQUESTED" ? "Provide" : "+ Upload"}
                                          </span>
                                        </button>
                                      );
                                    })}

                                    {/* Custom items requested by the Service Provider */}
                                    {item.nextMilestonePlan.ownerCustomRequests.map((cr) =>
                                      cr.status !== "REQUESTED" ? (
                                        <span
                                          key={cr.id}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-pine-soft/80 text-pine border border-[#c3dad2]"
                                        >
                                          <CheckCircle2 className="w-3 h-3" />
                                          {cr.title}
                                        </span>
                                      ) : (
                                        <button
                                          key={cr.id}
                                          type="button"
                                          onClick={() =>
                                            onOpenDataRoom?.({
                                              category: item.category,
                                              editDocId: cr.docId ?? undefined,
                                            })
                                          }
                                          title={cr.notes || "Requested by service provider"}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-brass-soft/80 text-ink border border-[#e4d3b3] hover:border-pine hover:text-pine"
                                        >
                                          <Upload className="w-3 h-3 text-brass" />
                                          <span>{cr.title}</span>
                                          <span className="text-[10px] font-semibold text-pine">
                                            Provide
                                          </span>
                                        </button>
                                      )
                                    )}
                                  </div>
                                )}

                                {item.nextMilestonePlan.notNeededLabels.length > 0 && (
                                  <p className="text-[11px] text-ink-muted pt-1">
                                    <span className="font-mono uppercase text-[10px]">
                                      Marked Not Needed by{" "}
                                      {item.nextMilestonePlan.confirmedByFirm || item.roleLabel}:
                                    </span>{" "}
                                    {item.nextMilestonePlan.notNeededLabels.join(", ")}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* RIGHT SECTION: SERVICE PROVIDER DELIVERABLES & FILES TO UPLOAD */}
                            <div className="p-4 rounded-lg bg-surface border border-hairline space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-mono uppercase tracking-wider text-brass font-semibold">
                                  Service Provider Deliverables ({item.roleLabel})
                                </span>
                                {item.downstreamRoles.length > 0 && (
                                  <span className="text-[10px] text-ink-muted truncate">
                                    Routes →{" "}
                                    {item.downstreamRoles
                                      .slice(0, 2)
                                      .map((dr) => SERVICE_CATEGORIES[dr]?.shortLabel ?? dr)
                                      .join(", ")}
                                  </span>
                                )}
                              </div>

                              {/* Provider Milestone Deliverables */}
                              <ul className="space-y-1.5">
                                {item.nextMilestonePlan.providerDeliverables.map((deliv) => (
                                  <li
                                    key={deliv.label}
                                    className="text-xs text-ink-secondary flex items-start gap-1.5 leading-snug"
                                  >
                                    <CheckCircle2
                                      className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                        deliv.done ? "text-pine" : "text-ink-muted/60"
                                      }`}
                                    />
                                    <span className={deliv.done ? "line-through text-ink-muted" : "text-ink"}>
                                      {deliv.label}
                                    </span>
                                  </li>
                                ))}
                              </ul>

                              {/* Section 2: Service Provider Files to Upload */}
                              <div className="pt-2 border-t border-hairline/70 space-y-1.5">
                                <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
                                  Service Provider Files to Upload
                                </p>
                                {item.nextMilestonePlan.providerRequiredFiles.length === 0 &&
                                item.nextMilestonePlan.providerCustomItems.length === 0 ? (
                                  <p className="text-xs text-ink-muted">
                                    Uploaded by {item.firmName || item.roleLabel} via the Provider Portal upon completion.
                                  </p>
                                ) : (
                                  <div className="flex flex-wrap gap-1.5">
                                    {item.nextMilestonePlan.providerRequiredFiles.map((pf) => (
                                      <span
                                        key={pf.docType}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium border ${
                                          pf.uploaded
                                            ? "bg-pine-soft/80 text-pine border-[#c3dad2]"
                                            : "bg-canvas text-ink-secondary border-hairline"
                                        }`}
                                      >
                                        {pf.uploaded ? (
                                          <CheckCircle2 className="w-3 h-3 text-pine" />
                                        ) : (
                                          <ArrowRight className="w-3 h-3 text-brass" />
                                        )}
                                        <span>{pf.shortLabel}</span>
                                        <span className="text-[10px] text-ink-muted">
                                          ({pf.producerLabel}:{" "}
                                          {pf.uploaded ? "Uploaded" : "Pending"})
                                        </span>
                                      </span>
                                    ))}
                                    {item.nextMilestonePlan.providerCustomItems.map((pci) => (
                                      <span
                                        key={pci.id}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium border ${
                                          pci.uploaded
                                            ? "bg-pine-soft/80 text-pine border-[#c3dad2]"
                                            : "bg-canvas text-ink-secondary border-hairline"
                                        }`}
                                      >
                                        {pci.uploaded ? (
                                          <CheckCircle2 className="w-3 h-3 text-pine" />
                                        ) : (
                                          <ArrowRight className="w-3 h-3 text-brass" />
                                        )}
                                        <span>{pci.title}</span>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Linked Project Milestones & Open Peer Requests */}
                              {item.linkedMilestones.length > 0 && (
                                <div className="pt-2 border-t border-hairline/70 space-y-1.5">
                                  <p className="text-[10px] font-mono uppercase text-ink-muted">
                                    Tracked Milestones
                                  </p>
                                  {item.linkedMilestones.map((ms) => (
                                    <div
                                      key={ms.id}
                                      className="flex items-center justify-between gap-2 text-xs p-2 rounded bg-canvas border border-hairline"
                                    >
                                      <span
                                        className={`truncate ${
                                          ms.status === "COMPLETED"
                                            ? "line-through text-ink-muted"
                                            : "text-ink font-medium"
                                        }`}
                                      >
                                        {ms.title}
                                      </span>
                                      <select
                                        aria-label={`Status for ${ms.title}`}
                                        disabled={busyId === ms.id}
                                        value={ms.status}
                                        onChange={(e) =>
                                          updateMilestoneStatus(ms.id, e.target.value)
                                        }
                                        className="px-1.5 py-0.5 text-[10px] font-mono rounded border border-hairline bg-surface text-ink shrink-0"
                                      >
                                        {MILESTONE_STATUSES.map((st) => (
                                          <option key={st} value={st}>
                                            {st.replaceAll("_", " ")}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {item.openPeerRequests.length > 0 && (
                                <div className="pt-1.5 border-t border-hairline/70 space-y-1">
                                  <p className="text-[11px] font-medium text-brass flex items-center gap-1">
                                    <Share2 className="w-3 h-3" />
                                    Open Inter-Party Requests ({item.openPeerRequests.length}):
                                  </p>
                                  {item.openPeerRequests.slice(0, 2).map((pr) => (
                                    <p
                                      key={pr.id}
                                      className="text-[11px] text-ink-secondary truncate"
                                    >
                                      • {pr.subject} ({pr.fromName} → {pr.toName})
                                    </p>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* 3. MASTER MILESTONE SCHEDULE + DEAL ROOM ACTIVITY LOG */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <section className="arch-card rounded-xl overflow-hidden">
            <div className="p-5 border-b border-hairline flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-pine" />
                <h3 className="text-sm font-semibold text-ink">
                  Master Deliverable & Closing Milestones ({completedMilestones}/{totalMilestones})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddMilestone((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-md bg-pine text-white hover:bg-pine-hover"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Milestone
              </button>
            </div>

            {showAddMilestone && (
              <form
                onSubmit={handleAddMilestone}
                className="p-5 bg-canvas/80 border-b border-hairline grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <div className="sm:col-span-2">
                  <input
                    required
                    placeholder="Milestone or deliverable title (e.g., Obtain City of Toronto Zoning Certificate)"
                    value={msTitle}
                    onChange={(e) => setMsTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                  />
                </div>
                <select
                  value={msPhase}
                  onChange={(e) => setMsPhase(e.target.value as MilestonePhase)}
                  className="px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                >
                  {PHASE_ORDER.map((p) => (
                    <option key={p} value={p}>
                      {PHASE_LABELS[p]}
                    </option>
                  ))}
                </select>
                <select
                  value={msRequirementId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setMsRequirementId(id);
                    const matched = consultants.find((c) => c.requirementId === id);
                    if (matched) {
                      setMsPhase(matched.phase);
                      setMsOwner(matched.firmName || matched.roleLabel);
                    }
                  }}
                  className="px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                >
                  <option value="">Link to Consultant (optional)</option>
                  {consultants.map((c) => (
                    <option key={c.requirementId} value={c.requirementId}>
                      {c.roleLabel} {c.firmName ? `— ${c.firmName}` : "(Unassigned)"}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={msDueDate}
                  onChange={(e) => setMsDueDate(e.target.value)}
                  className="px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                />
                <input
                  required
                  placeholder="Responsible firm / owner"
                  value={msOwner}
                  onChange={(e) => setMsOwner(e.target.value)}
                  className="px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                />
                <div className="sm:col-span-2">
                  <input
                    placeholder="Deliverable notes or prerequisites (optional)"
                    value={msNotes}
                    onChange={(e) => setMsNotes(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddMilestone(false)}
                    className="px-3 py-1.5 text-xs text-ink-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingMs}
                    className="px-4 py-1.5 text-xs font-semibold rounded-md bg-pine text-white hover:bg-pine-hover"
                  >
                    {savingMs ? "Saving..." : "Save Milestone"}
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-hairline">
              {PHASE_ORDER.map((phase) => {
                const items = project.milestones.filter((m) => m.phase === phase);
                if (items.length === 0) return null;
                return (
                  <div key={phase}>
                    <div className="px-5 py-2 bg-canvas/70 text-[11px] font-mono uppercase tracking-wider text-ink-muted border-b border-hairline">
                      {PHASE_LABELS[phase]}
                    </div>
                    <div className="divide-y divide-hairline">
                      {items.map((ms) => (
                        <div
                          key={ms.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-canvas/40 transition-colors"
                        >
                          <div className="space-y-1 min-w-0">
                            <span
                              className={`text-sm font-medium block ${
                                ms.status === "COMPLETED"
                                  ? "line-through text-ink-muted"
                                  : "text-ink"
                              }`}
                            >
                              {ms.title}
                            </span>
                            <p className="text-xs text-ink-secondary">
                              Owner: <span className="font-medium text-ink">{ms.ownerName}</span>{" "}
                              <span className="text-ink-muted">·</span>{" "}
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-ink-muted" />
                                Due {formatDate(ms.dueDate)}
                              </span>
                            </p>
                            {ms.notes && (
                              <p className="text-xs text-ink-muted leading-relaxed">{ms.notes}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              aria-label={`Status for ${ms.title}`}
                              disabled={busyId === ms.id}
                              value={ms.status}
                              onChange={(e) => updateMilestoneStatus(ms.id, e.target.value)}
                              className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-hairline bg-surface text-ink focus:outline-none focus:border-pine"
                            >
                              {MILESTONE_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st.replaceAll("_", " ")}
                                </option>
                              ))}
                            </select>
                            <StatusBadge status={ms.status} className="hidden sm:inline-flex" />
                            <button
                              type="button"
                              onClick={() => deleteMilestone(ms.id)}
                              disabled={busyId === ms.id}
                              className="p-1.5 text-ink-muted hover:text-[#a63a2b] transition-colors"
                              title="Remove milestone"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right 4 cols: Project & Consultant Activity Log */}
        <aside className="lg:col-span-4 arch-card rounded-xl overflow-hidden">
          <div className="p-5 border-b border-hairline flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-pine" />
            <h3 className="text-sm font-semibold text-ink">Project & Consultant Log</h3>
          </div>

          <form
            onSubmit={handlePostNote}
            className="p-4 border-b border-hairline bg-canvas/60 space-y-2.5"
          >
            <textarea
              rows={2}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Log a consultant update, blocker, or reliance letter note..."
              className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink focus:outline-none focus:border-pine"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={postingNote || !noteContent.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
              >
                <Send className="w-3 h-3" />
                {postingNote ? "Posting..." : "Post Update"}
              </button>
            </div>
          </form>

          <div className="divide-y divide-hairline max-h-[540px] overflow-y-auto">
            {project.notes.length === 0 ? (
              <p className="p-5 text-xs text-ink-muted">No project activity recorded yet.</p>
            ) : (
              project.notes.map((note) => (
                <div key={note.id} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">{note.authorName}</span>
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-subtle text-ink-muted">
                      {note.authorRole}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary leading-relaxed">{note.content}</p>
                  <p className="text-[10px] text-ink-muted font-mono">
                    {formatDate(note.createdAt)}
                  </p>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
