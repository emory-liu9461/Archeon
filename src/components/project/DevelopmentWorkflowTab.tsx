"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  HardHat,
  Layers,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
} from "lucide-react";
import {
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LIST,
  formatCurrency,
  formatDate,
  type ServiceCategory,
} from "@/lib/constants";
import {
  DEVELOPMENT_ITEM_STATUSES,
  DEVELOPMENT_ITEM_STATUS_MAP,
  DEVELOPMENT_ITEM_TYPES,
  DEVELOPMENT_ITEM_TYPE_MAP,
  DEVELOPMENT_MANAGEMENT_MODES,
  DEVELOPMENT_PHASES,
  DEVELOPMENT_PHASE_MAP,
  getDevelopmentPhaseIndex,
  getSuggestedPhaseSteps,
  type DevelopmentItemStatus,
  type DevelopmentItemType,
  type DevelopmentManagementMode,
  type DevelopmentPhaseKey,
} from "@/lib/development-workflow";
import { DevelopmentOpsPanels } from "./DevelopmentOpsPanels";
import type { SerializedDevelopmentWorkItem, SerializedProject } from "./types";

interface DevelopmentWorkflowTabProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
  onOpenMatching?: () => void;
  actorRole?: "PROJECT_OWNER" | "DEVELOPMENT_MANAGER";
  actorName?: string;
}

export function DevelopmentWorkflowTab({
  project,
  onRefresh,
  onOpenMatching,
  actorRole = "PROJECT_OWNER",
  actorName,
}: DevelopmentWorkflowTabProps) {
  const currentPhase = (project.developmentPhase || "PRE_DEVELOPMENT") as DevelopmentPhaseKey;
  const currentPhaseIdx = getDevelopmentPhaseIndex(currentPhase);
  const currentMode = (project.developmentManagementMode || "EXTERNAL_DM") as DevelopmentManagementMode;

  const [selectedPhase, setSelectedPhase] = useState<DevelopmentPhaseKey>(currentPhase);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingDm, setEditingDm] = useState(false);

  // DM assignment form
  const [dmMode, setDmMode] = useState<DevelopmentManagementMode>(currentMode);
  const [dmName, setDmName] = useState(project.developmentManagerName ?? "");
  const [dmContact, setDmContact] = useState(project.developmentManagerContact ?? "");
  const [dmEmail, setDmEmail] = useState(project.developmentManagerEmail ?? "");
  const [allowDmUploads, setAllowDmUploads] = useState(project.allowDmUploads ?? true);
  const [savingDm, setSavingDm] = useState(false);

  // Work item creation form
  const [itemTitle, setItemTitle] = useState("");
  const [itemType, setItemType] = useState<DevelopmentItemType>("PERMIT_APPROVAL");
  const [assignedCategory, setAssignedCategory] = useState<string>("ARCHITECT");
  const [assignedPartyName, setAssignedPartyName] = useState("");
  const [itemStatus, setItemStatus] = useState<DevelopmentItemStatus>("IN_PROGRESS");
  const [dueDate, setDueDate] = useState("");
  const [budgetAmount, setBudgetAmount] = useState("");
  const [actualAmount, setActualAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [savingItem, setSavingItem] = useState(false);
  const [seedingPhase, setSeedingPhase] = useState(false);
  const [seedingStepTitle, setSeedingStepTitle] = useState<string | null>(null);
  const [updatingPhase, setUpdatingPhase] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAcquired =
    project.closingPhase === "POST_CLOSE" || project.status === "CLOSED";
  const allItems: SerializedDevelopmentWorkItem[] = project.developmentWorkItems ?? [];
  const selectedPhaseMeta = DEVELOPMENT_PHASE_MAP[selectedPhase] ?? DEVELOPMENT_PHASES[0];
  const phaseItems = allItems.filter((i) => i.phase === selectedPhase);
  const suggestedSteps = getSuggestedPhaseSteps(selectedPhase, { isAcquired });
  const existingPhaseTitles = new Set(phaseItems.map((i) => i.title.toLowerCase()));
  const remainingSuggestedSteps = suggestedSteps.filter(
    (s) => !existingPhaseTitles.has(s.title.toLowerCase())
  );

  // Map already-engaged or awarded consultant firms by service category
  const firmByCategory = new Map<string, string>();
  for (const reqItem of project.requirements ?? []) {
    const awardedBid = reqItem.awardedBidId
      ? reqItem.bids.find((b) => b.id === reqItem.awardedBidId)
      : null;
    const firmName = reqItem.assignedFirmName || awardedBid?.provider?.name || null;
    if (firmName && !firmByCategory.has(reqItem.category)) {
      firmByCategory.set(reqItem.category, firmName);
    }
  }

  const totalApproved = allItems.filter((i) => i.status === "APPROVED").length;
  const totalBlocked = allItems.filter((i) => i.status === "BLOCKED").length;
  const totalBudgeted = allItems.reduce((s, i) => s + (i.budgetAmount ?? 0), 0);
  const totalActual = allItems.reduce((s, i) => s + (i.actualAmount ?? 0), 0);

  const resolvedActorName =
    actorName ||
    (actorRole === "DEVELOPMENT_MANAGER"
      ? project.developmentManagerContact || project.developmentManagerName || "Development Manager"
      : project.sponsorContact || project.sponsorName);

  const resolvedUploadRole =
    actorRole === "DEVELOPMENT_MANAGER"
      ? "DEVELOPMENT_MANAGER"
      : currentMode === "OWNER_LED"
        ? "OWNER_DM"
        : currentMode === "CO_DEVELOPMENT"
          ? "CO_DM"
          : "PROJECT_OWNER";

  async function handleQuickModeSwitch(nextMode: DevelopmentManagementMode) {
    setDmMode(nextMode);
    setSavingDm(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ developmentManagementMode: nextMode }),
      });
      if (!res.ok) throw new Error("Failed to update development management mode");
      const modeLabel =
        DEVELOPMENT_MANAGEMENT_MODES.find((m) => m.value === nextMode)?.label ?? nextMode;
      setFeedback(`Development leadership set to: ${modeLabel}.`);
      if (nextMode !== "OWNER_LED" && !project.developmentManagerName) {
        setEditingDm(true);
      }
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update mode");
    } finally {
      setSavingDm(false);
    }
  }

  async function handleSaveDm(e: React.FormEvent) {
    e.preventDefault();
    setSavingDm(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          developmentManagementMode: dmMode,
          developmentManagerName: dmName,
          developmentManagerContact: dmContact,
          developmentManagerEmail: dmEmail,
          allowDmUploads,
        }),
      });
      if (!res.ok) throw new Error("Failed to update Development Manager");
      setEditingDm(false);
      setFeedback("Development management setup updated.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save Development Manager");
    } finally {
      setSavingDm(false);
    }
  }

  async function handleSetActivePhase(phaseKey: DevelopmentPhaseKey) {
    setUpdatingPhase(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ developmentPhase: phaseKey }),
      });
      if (!res.ok) throw new Error("Failed to update active development phase");
      setSelectedPhase(phaseKey);
      setFeedback(`Active development phase set to ${DEVELOPMENT_PHASE_MAP[phaseKey].label}.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update phase");
    } finally {
      setUpdatingPhase(false);
    }
  }

  async function handleSeedPhase(templateTitle?: string) {
    if (templateTitle) {
      setSeedingStepTitle(templateTitle);
    } else {
      setSeedingPhase(true);
    }
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/development-items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "seed_phase",
          phase: selectedPhase,
          templateTitle,
          uploadedBy: resolvedActorName,
          uploadedByRole: resolvedUploadRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load checklist");
      setFeedback(
        templateTitle
          ? `Added suggested step "${templateTitle}" to ${selectedPhaseMeta.label}.`
          : data.addedCount > 0
            ? `Added ${data.addedCount} suggested steps for ${selectedPhaseMeta.label}.`
            : `All suggested steps for ${selectedPhaseMeta.label} are already in place.`
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load starter checklist");
    } finally {
      setSeedingPhase(false);
      setSeedingStepTitle(null);
    }
  }

  async function handleCreateItem(e: React.FormEvent) {
    e.preventDefault();
    if (!itemTitle.trim()) return;
    setSavingItem(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("phase", selectedPhase);
      fd.append("itemType", itemType);
      fd.append("title", itemTitle.trim());
      if (assignedCategory) fd.append("assignedCategory", assignedCategory);
      if (assignedPartyName.trim()) fd.append("assignedPartyName", assignedPartyName.trim());
      fd.append("status", itemStatus);
      if (dueDate) fd.append("dueDate", dueDate);
      if (budgetAmount) fd.append("budgetAmount", budgetAmount);
      if (actualAmount) fd.append("actualAmount", actualAmount);
      if (notes.trim()) fd.append("notes", notes.trim());
      fd.append("uploadedBy", resolvedActorName);
      fd.append("uploadedByRole", resolvedUploadRole);
      fd.append("syncToVault", "true");
      if (file) fd.append("file", file);

      const res = await fetch(`/api/projects/${project.id}/development-items`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add development item");

      setItemTitle("");
      setAssignedPartyName("");
      setDueDate("");
      setBudgetAmount("");
      setActualAmount("");
      setNotes("");
      setFile(null);
      setShowAddForm(false);
      setFeedback(
        file
          ? "Work item added and attached document synced to the Data Room Vault."
          : "Development work item added."
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add item");
    } finally {
      setSavingItem(false);
    }
  }

  async function handleStatusChange(itemId: string, nextStatus: DevelopmentItemStatus) {
    setBusyItemId(itemId);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/development-items`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, status: nextStatus }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleDeleteItem(itemId: string) {
    setBusyItemId(itemId);
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/development-items?itemId=${encodeURIComponent(itemId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to remove item");
      setFeedback("Work item removed.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete item");
    } finally {
      setBusyItemId(null);
    }
  }

  const nextPhaseMeta =
    currentPhaseIdx < DEVELOPMENT_PHASES.length - 1
      ? DEVELOPMENT_PHASES[currentPhaseIdx + 1]
      : null;

  return (
    <div className="space-y-6">
      {/* Top Banner: Development Manager Coordination (separate from Property Management) */}
      <section className="arch-card rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <HardHat className="w-4 h-4 text-brass" />
              <span className="font-mono text-[11px] uppercase tracking-wider text-brass font-semibold">
                Development Phase Workflow · Coordinated by Development Manager
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-subtle text-ink-secondary border border-hairline">
                Separate from Property Management
              </span>
            </div>
            <h2 className="text-lg font-semibold text-ink">
              Building Development Lifecycle — Pre-Development to Occupancy Handover
            </h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Track rezoning, site plan approvals, building permits, GC tendering, monthly PQS
              construction draws, and occupancy commissioning outside of stabilized lease &amp;
              operating bill workflows. Once complete, hand the stabilized asset over to Property
              Management.
            </p>
          </div>

          {/* Assigned Development Leadership Box */}
          <div className="rounded-lg bg-canvas border border-hairline p-3.5 min-w-[290px] max-w-sm space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-pine font-semibold">
                <UserCheck className="w-3.5 h-3.5" />
                {currentMode === "OWNER_LED"
                  ? "Owner as Development Manager"
                  : currentMode === "CO_DEVELOPMENT"
                    ? "Co-Development Management"
                    : "External Development Manager"}
              </span>
              {actorRole === "PROJECT_OWNER" && currentMode !== "OWNER_LED" && (
                <button
                  type="button"
                  onClick={() => setEditingDm((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-pine hover:underline"
                >
                  <Pencil className="w-3 h-3" />
                  {editingDm ? "Cancel" : project.developmentManagerName ? "Edit DM" : "Assign DM"}
                </button>
              )}
            </div>

            {currentMode === "OWNER_LED" ? (
              <div className="text-xs space-y-0.5">
                <p className="font-semibold text-ink">{project.sponsorName}</p>
                <p className="text-ink-secondary">{project.sponsorContact} (Project Owner)</p>
                <p className="text-[11px] text-pine pt-1">
                  Self-managed — Owner leads all 6 development phases directly.
                </p>
              </div>
            ) : currentMode === "CO_DEVELOPMENT" ? (
              <div className="text-xs space-y-2">
                <div className="pb-1.5 border-b border-hairline">
                  <p className="text-[10px] font-mono uppercase text-pine">Co-DM · Project Owner</p>
                  <p className="font-semibold text-ink">{project.sponsorName}</p>
                  <p className="text-ink-secondary">{project.sponsorContact}</p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase text-brass">
                    Co-DM · External Development Manager
                  </p>
                  {project.developmentManagerName ? (
                    <>
                      <p className="font-semibold text-ink">{project.developmentManagerName}</p>
                      {project.developmentManagerContact && (
                        <p className="text-ink-secondary">{project.developmentManagerContact}</p>
                      )}
                      {project.developmentManagerEmail && (
                        <p className="text-[11px] font-mono text-ink-muted">
                          {project.developmentManagerEmail}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-ink-muted">
                      No external Co-DM assigned yet — click &ldquo;Assign DM&rdquo; to add one.
                    </p>
                  )}
                </div>
              </div>
            ) : project.developmentManagerName ? (
              <div className="text-xs space-y-0.5">
                <p className="font-semibold text-ink">{project.developmentManagerName}</p>
                {project.developmentManagerContact && (
                  <p className="text-ink-secondary">{project.developmentManagerContact}</p>
                )}
                {project.developmentManagerEmail && (
                  <p className="text-[11px] font-mono text-ink-muted">
                    {project.developmentManagerEmail}
                  </p>
                )}
                <p className="text-[11px] text-pine pt-1">
                  {project.allowDmUploads !== false
                    ? "Authorized to upload permits, drawings & draw certs"
                    : "Uploads restricted to Owner only"}
                </p>
              </div>
            ) : (
              <p className="text-xs text-ink-muted">
                No external Development Manager assigned yet. Switch to Owner-Led DM below or
                assign a DM firm.
              </p>
            )}
          </div>
        </div>

        {/* 3-Way Development Leadership Mode Switcher (Owner control) */}
        {actorRole === "PROJECT_OWNER" && (
          <div className="rounded-lg bg-canvas border border-hairline p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted font-semibold">
                Development Leadership Mode
              </span>
              <span className="text-[11px] text-ink-muted">
                Owner can lead alone, co-manage with a DM, or delegate to an external DM
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DEVELOPMENT_MANAGEMENT_MODES.map((m) => {
                const active = currentMode === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    disabled={savingDm}
                    onClick={() => handleQuickModeSwitch(m.value)}
                    className={`p-2.5 rounded-md border text-left transition-colors ${
                      active
                        ? "bg-pine text-white border-pine shadow-xs"
                        : "bg-surface text-ink border-hairline hover:border-pine/50"
                    }`}
                  >
                    <p className="text-xs font-semibold">{m.label}</p>
                    <p
                      className={`mt-0.5 text-[11px] leading-snug ${
                        active ? "text-white/85" : "text-ink-secondary"
                      }`}
                    >
                      {m.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Inline DM Assignment Form */}
        {editingDm && currentMode !== "OWNER_LED" && (
          <form
            onSubmit={handleSaveDm}
            className="rounded-lg bg-canvas border border-hairline p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                {currentMode === "CO_DEVELOPMENT"
                  ? "Co-Development Management Firm"
                  : "Development Management Firm"}
              </label>
              <input
                type="text"
                value={dmName}
                onChange={(e) => setDmName(e.target.value)}
                placeholder="e.g. Keystone Owner's Rep & Development Management"
                className="w-full px-3 py-1.5 rounded-md bg-surface border border-hairline text-xs text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                {currentMode === "CO_DEVELOPMENT"
                  ? "Lead Co-Development Manager"
                  : "Lead Development Manager"}
              </label>
              <input
                type="text"
                value={dmContact}
                onChange={(e) => setDmContact(e.target.value)}
                placeholder="e.g. Claire Desjardins, PMP, P.Eng."
                className="w-full px-3 py-1.5 rounded-md bg-surface border border-hairline text-xs text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                DM Contact Email
              </label>
              <input
                type="email"
                value={dmEmail}
                onChange={(e) => setDmEmail(e.target.value)}
                placeholder="cdesjardins@keystonepm.ca"
                className="w-full px-3 py-1.5 rounded-md bg-surface border border-hairline text-xs text-ink"
              />
            </div>
            <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowDmUploads}
                  onChange={(e) => setAllowDmUploads(e.target.checked)}
                  className="rounded border-hairline"
                />
                Allow {currentMode === "CO_DEVELOPMENT" ? "Co-Development Manager" : "Development Manager"} to upload drawings, permits &amp; draw packages directly
                to the Vault
              </label>
              <button
                type="submit"
                disabled={savingDm}
                className="px-4 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
              >
                {savingDm ? "Saving..." : "Save Development Manager"}
              </button>
            </div>
          </form>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-lg bg-canvas border border-hairline p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              Active Phase
            </p>
            <p className="mt-1 text-sm font-semibold text-ink">
              Phase {currentPhaseIdx + 1}/6 · {DEVELOPMENT_PHASE_MAP[currentPhase]?.shortLabel.replace(/^\d+\.\s*/, "")}
            </p>
          </div>
          <div className="rounded-lg bg-canvas border border-hairline p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              Deliverables Approved
            </p>
            <p className="mt-1 text-sm font-mono font-semibold text-pine">
              {totalApproved} / {allItems.length}
            </p>
          </div>
          <div className="rounded-lg bg-canvas border border-hairline p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              Tracked Budget / Draws
            </p>
            <p className="mt-1 text-sm font-mono font-semibold text-ink">
              {totalBudgeted > 0 ? formatCurrency(totalBudgeted, "CAD", true) : "—"}
              {totalActual > 0 && (
                <span className="text-[11px] text-pine font-normal ml-1.5">
                  ({formatCurrency(totalActual, "CAD", true)} actual)
                </span>
              )}
            </p>
          </div>
          <div className="rounded-lg bg-canvas border border-hairline p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              Blocked Items
            </p>
            <p
              className={`mt-1 text-sm font-mono font-semibold ${
                totalBlocked > 0 ? "text-[#a63026]" : "text-ink"
              }`}
            >
              {totalBlocked}
            </p>
          </div>
        </div>
      </section>

      {/* Feedback / Error */}
      {feedback && (
        <div className="rounded-lg bg-pine-soft border border-pine/20 px-4 py-2.5 text-xs text-pine flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-[#fdecea] border border-[#a63026]/20 px-4 py-2.5 text-xs text-[#a63026] flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={() => setError(null)} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* 6-Phase Development Pipeline Stepper */}
      <section className="arch-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-pine" />
            <h3 className="text-sm font-semibold text-ink">6-Phase Building Development Pipeline</h3>
          </div>
          {nextPhaseMeta && (
            <button
              type="button"
              disabled={updatingPhase}
              onClick={() => handleSetActivePhase(nextPhaseMeta.key)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
            >
              Advance Active Phase to {nextPhaseMeta.shortLabel}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          {DEVELOPMENT_PHASES.map((phase, idx) => {
            const itemsInPhase = allItems.filter((i) => i.phase === phase.key);
            const suggestedForPhase = getSuggestedPhaseSteps(phase.key, { isAcquired });
            const approvedInPhase = itemsInPhase.filter((i) => i.status === "APPROVED").length;
            const blockedInPhase = itemsInPhase.filter((i) => i.status === "BLOCKED").length;
            const activeWorkItems = itemsInPhase.filter(
              (i) => i.status === "IN_PROGRESS" || i.status === "SUBMITTED"
            );
            const isSelected = selectedPhase === phase.key;
            const isActive = currentPhase === phase.key;
            const isCompleted =
              idx < currentPhaseIdx ||
              (itemsInPhase.length > 0 && approvedInPhase === itemsInPhase.length);

            let phaseStateLabel = "Upcoming";
            let phaseBadgeClass = isSelected
              ? "bg-white/15 text-white/90"
              : "bg-subtle text-ink-muted border border-hairline";

            if (blockedInPhase > 0) {
              phaseStateLabel = `Blocked (${blockedInPhase})`;
              phaseBadgeClass = isSelected
                ? "bg-[#fdecea] text-[#a63026]"
                : "bg-[#fdecea] text-[#a63026] border border-[#a63026]/20";
            } else if (isActive) {
              phaseStateLabel =
                activeWorkItems.length > 0
                  ? "Active · In Progress"
                  : approvedInPhase > 0
                    ? "Active · Underway"
                    : "You Are Here";
              phaseBadgeClass = isSelected
                ? "bg-white/20 text-white"
                : "bg-brass text-white";
            } else if (isCompleted) {
              phaseStateLabel = "Completed";
              phaseBadgeClass = isSelected
                ? "bg-white/20 text-white"
                : "bg-pine-soft text-pine border border-pine/20";
            } else if (activeWorkItems.length > 0 || approvedInPhase > 0) {
              phaseStateLabel = "In Progress";
              phaseBadgeClass = isSelected
                ? "bg-white/20 text-white"
                : "bg-brass-soft text-brass";
            }

            const totalTracked = itemsInPhase.length;
            const progressDenom = totalTracked > 0 ? totalTracked : suggestedForPhase.length;
            const progressPct =
              progressDenom > 0 ? Math.round((approvedInPhase / progressDenom) * 100) : 0;

            const currentSpotlight =
              blockedInPhase > 0
                ? `Blocked: ${itemsInPhase.find((i) => i.status === "BLOCKED")?.title}`
                : activeWorkItems.length > 0
                  ? `Now: ${activeWorkItems[0].title}`
                  : isCompleted
                    ? "Phase gate cleared"
                    : isActive
                      ? `Next: ${
                          itemsInPhase.find((i) => i.status === "NOT_STARTED")?.title ??
                          suggestedForPhase[0]?.title ??
                          "Add first step"
                        }`
                      : `${suggestedForPhase.length} suggested steps`;

            return (
              <button
                key={phase.key}
                type="button"
                onClick={() => setSelectedPhase(phase.key)}
                className={`p-3 rounded-lg border text-left transition-all flex flex-col justify-between gap-2 ${
                  isSelected
                    ? "bg-pine text-white border-pine shadow-xs"
                    : isActive
                      ? "bg-brass-soft/50 border-brass text-ink"
                      : isCompleted
                        ? "bg-pine-soft/40 border-pine/25 text-ink hover:border-pine"
                        : "bg-canvas border-hairline text-ink-secondary hover:border-border-strong hover:text-ink"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`font-mono text-[10px] uppercase tracking-wider font-semibold ${
                        isSelected ? "text-white/80" : isActive ? "text-brass" : "text-ink-muted"
                      }`}
                    >
                      Phase {phase.order}
                    </span>
                    <span
                      className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded font-semibold truncate max-w-[110px] ${phaseBadgeClass}`}
                    >
                      {phaseStateLabel}
                    </span>
                  </div>
                  <p className="text-xs font-semibold leading-snug">
                    {phase.shortLabel.replace(/^\d+\.\s*/, "")}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p
                    title={currentSpotlight}
                    className={`text-[10px] leading-tight line-clamp-2 ${
                      isSelected ? "text-white/85" : "text-ink-secondary"
                    }`}
                  >
                    {currentSpotlight}
                  </p>
                  <div className="space-y-1">
                    <div
                      className={`h-1.5 w-full rounded-full overflow-hidden ${
                        isSelected ? "bg-white/20" : "bg-subtle"
                      }`}
                    >
                      <div
                        className={`h-full rounded-full transition-all ${
                          isSelected
                            ? "bg-white"
                            : blockedInPhase > 0
                              ? "bg-[#a63026]"
                              : isActive
                                ? "bg-brass"
                                : "bg-pine"
                        }`}
                        style={{ width: `${isCompleted ? 100 : progressPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className={isSelected ? "text-white/80" : "text-ink-muted"}>
                        {totalTracked > 0
                          ? `${approvedInPhase}/${totalTracked} done`
                          : `0/${suggestedForPhase.length} steps`}
                      </span>
                      <span className={isSelected ? "text-white/90" : "text-ink-secondary"}>
                        {isCompleted ? "100%" : `${progressPct}%`}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Phase Workspace */}
      {(() => {
        const selectedPhaseIdx = getDevelopmentPhaseIndex(selectedPhase);
        const approvedCount = phaseItems.filter((i) => i.status === "APPROVED").length;
        const inProgressCount = phaseItems.filter((i) => i.status === "IN_PROGRESS").length;
        const submittedCount = phaseItems.filter((i) => i.status === "SUBMITTED").length;
        const blockedCount = phaseItems.filter((i) => i.status === "BLOCKED").length;
        const isPhaseCompleted =
          selectedPhaseIdx < currentPhaseIdx ||
          (phaseItems.length > 0 && approvedCount === phaseItems.length);
        const isCurrentActive = selectedPhase === currentPhase;

        const currentPositionLabel =
          blockedCount > 0
            ? `Action Needed · ${blockedCount} Blocked`
            : isCurrentActive
              ? inProgressCount + submittedCount > 0
                ? "Current Active Phase · In Progress"
                : approvedCount > 0
                  ? "Current Active Phase · Underway"
                  : "Current Active Phase · Ready to Start"
              : isPhaseCompleted
                ? "Completed Phase"
                : selectedPhaseIdx > currentPhaseIdx
                  ? "Upcoming Phase · Not Started Yet"
                  : "In Progress";

        const firstBlocked = phaseItems.find((i) => i.status === "BLOCKED");
        const firstActive = phaseItems.find(
          (i) => i.status === "IN_PROGRESS" || i.status === "SUBMITTED"
        );
        const firstNotStarted = phaseItems.find((i) => i.status === "NOT_STARTED");
        const nextSuggested = remainingSuggestedSteps[0];

        const positionFocusText = firstBlocked
          ? `Blocked on: ${firstBlocked.title}`
          : firstActive
            ? `Currently working on: ${firstActive.title}`
            : firstNotStarted
              ? `Next tracked step: ${firstNotStarted.title}`
              : nextSuggested
                ? `Next suggested step: ${nextSuggested.title}`
                : "All steps in this phase are complete — ready for phase gate sign-off.";

        const denom = phaseItems.length > 0 ? phaseItems.length : suggestedSteps.length;
        const pct = denom > 0 ? Math.round((approvedCount / denom) * 100) : 0;

        return (
      <section className="arch-card rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-hairline">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider px-2 py-0.5 rounded bg-pine-soft text-pine font-semibold">
                Phase {selectedPhaseMeta.order} of 6
              </span>
              <span
                className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded font-semibold ${
                  blockedCount > 0
                    ? "bg-[#fdecea] text-[#a63026]"
                    : isCurrentActive
                      ? "bg-brass-soft text-brass"
                      : isPhaseCompleted
                        ? "bg-pine-soft text-pine"
                        : "bg-subtle text-ink-secondary border border-hairline"
                }`}
              >
                {currentPositionLabel}
              </span>
              {!isCurrentActive && (
                <button
                  type="button"
                  disabled={updatingPhase}
                  onClick={() => handleSetActivePhase(selectedPhase)}
                  className="text-[11px] font-semibold text-pine hover:underline"
                >
                  Move Project Here
                </button>
              )}
            </div>
            <h3 className="text-base font-semibold text-ink">{selectedPhaseMeta.label}</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              {selectedPhaseMeta.summary}
            </p>
            <p className="text-xs text-ink">
              <span className="font-semibold text-pine">Phase Gate:</span>{" "}
              {selectedPhaseMeta.gateDeliverable}
            </p>

            {/* Live Project Position Strip for Selected Phase */}
            <div className="mt-2 rounded-lg bg-canvas border border-hairline px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <p className="text-[11px] font-semibold text-ink">
                  Where the project is at:{" "}
                  <span className={blockedCount > 0 ? "text-[#a63026]" : "text-pine"}>
                    {positionFocusText}
                  </span>
                </p>
                <p className="text-[11px] font-mono text-ink-muted">
                  {approvedCount} approved · {inProgressCount} in progress · {submittedCount} under
                  review · {blockedCount} blocked ({isPhaseCompleted ? "100" : pct}%)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-ink-muted mr-1">Key disciplines:</span>
              {selectedPhaseMeta.keyDisciplines.map((cat) => (
                <span
                  key={cat}
                  className="text-[10px] font-mono px-2 py-0.5 rounded bg-subtle text-ink-secondary border border-hairline"
                >
                  {SERVICE_CATEGORIES[cat]?.shortLabel ?? cat}
                </span>
              ))}
              {onOpenMatching && (
                <button
                  type="button"
                  onClick={onOpenMatching}
                  className="text-[11px] font-semibold text-pine hover:underline ml-1"
                >
                  Match Consultants →
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={seedingPhase || remainingSuggestedSteps.length === 0}
              onClick={() => handleSeedPhase()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-pine hover:text-pine disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-brass" />
              {seedingPhase
                ? "Loading..."
                : remainingSuggestedSteps.length === 0
                  ? "All Suggested Steps Added"
                  : `Add All Suggested Steps (${remainingSuggestedSteps.length})`}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddForm ? "Close Form" : "Add Work Item"}
            </button>
          </div>
        </div>

        {/* Add Work Item Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreateItem}
            className="rounded-lg bg-canvas border border-hairline p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-ink">
                New Work Item in {selectedPhaseMeta.label}
              </p>
              <span className="text-[11px] text-ink-muted">
                Attached files automatically sync to Data Room &amp; Vault
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Deliverable / Permit / Draw Title *
                </label>
                <input
                  type="text"
                  required
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  placeholder="e.g. Site Plan Approval (SPA) 2nd Submission / Draw #3 PQS Certification"
                  className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Item Type
                </label>
                <select
                  value={itemType}
                  onChange={(e) => setItemType(e.target.value as DevelopmentItemType)}
                  className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
                >
                  {DEVELOPMENT_ITEM_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Lead Discipline
                </label>
                <select
                  value={assignedCategory}
                  onChange={(e) => setAssignedCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
                >
                  <option value="">General / Municipal</option>
                  {SERVICE_CATEGORY_LIST.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Assigned Firm / Authority
                </label>
                <input
                  type="text"
                  value={assignedPartyName}
                  onChange={(e) => setAssignedPartyName(e.target.value)}
                  placeholder="e.g. City of Vancouver / EllisDon / B+H Architects"
                  className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Status
                </label>
                <select
                  value={itemStatus}
                  onChange={(e) => setItemStatus(e.target.value as DevelopmentItemStatus)}
                  className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
                >
                  {DEVELOPMENT_ITEM_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Target Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Budget / Draw Amount (CAD)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  placeholder="e.g. 250000"
                  className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Actual / Certified (CAD)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={actualAmount}
                  onChange={(e) => setActualAmount(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Coordination Notes / Municipal Comments
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Conditions, reviewer comments, holdback notes, or dependencies..."
                  className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Attach Drawing / Permit / Cert (Optional)
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-md bg-surface border border-dashed border-hairline text-xs text-ink-secondary cursor-pointer hover:border-pine">
                  <Upload className="w-3.5 h-3.5 text-pine shrink-0" />
                  <span className="truncate">{file ? file.name : "Choose file..."}</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-surface border border-hairline text-ink-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingItem}
                className="px-4 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
              >
                {savingItem ? "Saving..." : "Save Work Item"}
              </button>
            </div>
          </form>
        )}

        {/* Active Phase Work Items List */}
        {phaseItems.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted font-medium">
                Active Work Items in {selectedPhaseMeta.label} ({phaseItems.length})
              </p>
            </div>
            <div className="divide-y divide-hairline border border-hairline rounded-lg overflow-hidden bg-surface">
              {phaseItems.map((item, idx) => {
                const typeMeta =
                  DEVELOPMENT_ITEM_TYPE_MAP[item.itemType as DevelopmentItemType] ?? {
                    shortLabel: item.itemType,
                    label: item.itemType,
                  };
                const statusMeta =
                  DEVELOPMENT_ITEM_STATUS_MAP[item.status as DevelopmentItemStatus] ??
                  DEVELOPMENT_ITEM_STATUS_MAP.NOT_STARTED;
                const catMeta = item.assignedCategory
                  ? SERVICE_CATEGORIES[item.assignedCategory as ServiceCategory]
                  : null;
                const catLabel = catMeta?.label ?? catMeta?.shortLabel ?? item.assignedCategory;
                const resolvedFirm =
                  item.assignedPartyName ||
                  (item.assignedCategory ? firmByCategory.get(item.assignedCategory) : null);

                return (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-canvas/60 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-ink text-white">
                          Step {idx + 1}
                        </span>
                        <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-subtle text-ink-secondary border border-hairline">
                          {typeMeta.shortLabel}
                        </span>
                        {catLabel && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-pine-soft text-pine border border-pine/20">
                            <UserCheck className="w-3 h-3" />
                            Consultant: {catLabel}
                          </span>
                        )}
                        {resolvedFirm && (
                          <span className="text-[11px] font-medium text-ink inline-flex items-center gap-1 px-2 py-0.5 rounded bg-canvas border border-hairline">
                            <Building2 className="w-3 h-3 text-pine" />
                            {resolvedFirm}
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-semibold text-ink">{item.title}</p>

                      {item.notes && (
                        <p className="text-xs text-ink-secondary leading-relaxed">{item.notes}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
                        {item.dueDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Due {formatDate(item.dueDate)}
                          </span>
                        )}
                        {item.budgetAmount != null && (
                          <span className="font-mono text-ink-secondary">
                            Budget: {formatCurrency(item.budgetAmount, "CAD", true)}
                            {item.actualAmount != null &&
                              ` · Actual: ${formatCurrency(item.actualAmount, "CAD", true)}`}
                          </span>
                        )}
                        <span>
                          Logged by {item.uploadedBy} (
                          {item.uploadedByRole === "DEVELOPMENT_MANAGER"
                            ? "DM"
                            : item.uploadedByRole === "OWNER_DM"
                              ? "Owner · DM"
                              : item.uploadedByRole === "CO_DM"
                                ? "Owner · Co-DM"
                                : "Owner"}
                          )
                        </span>
                        {item.fileUrl && item.fileName && (
                          <a
                            href={item.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-pine font-medium hover:underline"
                          >
                            <FileText className="w-3 h-3" />
                            {item.fileName}
                            <Download className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={`Status for ${item.title}`}
                        value={item.status}
                        disabled={busyItemId === item.id}
                        onChange={(e) =>
                          handleStatusChange(item.id, e.target.value as DevelopmentItemStatus)
                        }
                        className={`text-xs font-medium px-2.5 py-1.5 rounded-md border border-hairline cursor-pointer ${statusMeta.badgeClass}`}
                      >
                        {DEVELOPMENT_ITEM_STATUSES.map((s) => (
                          <option key={s.value} value={s.value} className="bg-surface text-ink">
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busyItemId === item.id}
                        onClick={() => handleDeleteItem(item.id)}
                        title="Delete work item"
                        className="p-1.5 rounded-md text-ink-muted hover:text-[#a63026] hover:bg-[#fdecea] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Suggested Steps Roadmap with Assigned Consultants */}
        {remainingSuggestedSteps.length > 0 && (
          <div className="rounded-lg border border-hairline bg-canvas overflow-hidden">
            <div className="px-4 py-3 border-b border-hairline bg-subtle/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-brass shrink-0" />
                  <h4 className="text-xs font-semibold text-ink">
                    Suggested Steps for {selectedPhaseMeta.label}
                  </h4>
                  {selectedPhase === "PRE_DEVELOPMENT" && !isAcquired && (
                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-brass-soft text-brass font-semibold">
                      Starts with Acquisition · Pre-Close
                    </span>
                  )}
                  {selectedPhase === "PRE_DEVELOPMENT" && isAcquired && (
                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-pine-soft text-pine font-semibold">
                      Site Acquired · Post-Close
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-ink-secondary">
                  {phaseItems.length === 0
                    ? "Recommended Canadian CRE sequence for this phase with the responsible consultant assigned to each step. Add individual steps or load the full checklist."
                    : `${remainingSuggestedSteps.length} more recommended step${remainingSuggestedSteps.length === 1 ? "" : "s"} available to add to this phase.`}
                </p>
              </div>
              <button
                type="button"
                disabled={seedingPhase}
                onClick={() => handleSeedPhase()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50 shrink-0 self-start sm:self-center"
              >
                <Plus className="w-3.5 h-3.5" />
                {seedingPhase
                  ? "Adding All..."
                  : `Add All (${remainingSuggestedSteps.length})`}
              </button>
            </div>

            <div className="divide-y divide-hairline bg-surface">
              {suggestedSteps.map((step, index) => {
                const alreadyAdded = existingPhaseTitles.has(step.title.toLowerCase());
                if (alreadyAdded) return null;

                const leadMeta = SERVICE_CATEGORIES[step.assignedCategory];
                const leadLabel = leadMeta?.label ?? step.assignedCategory;
                const engagedFirm = firmByCategory.get(step.assignedCategory) ?? null;
                const typeMeta = DEVELOPMENT_ITEM_TYPE_MAP[step.itemType];
                const isAddingThis = seedingStepTitle === step.title;

                return (
                  <div
                    key={step.title}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-canvas/50 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded ${
                            step.onlyIfNotAcquired
                              ? "bg-brass text-white"
                              : "bg-pine text-white"
                          }`}
                        >
                          Step {index + 1}
                        </span>
                        {step.onlyIfNotAcquired && (
                          <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-brass-soft text-brass font-semibold">
                            Acquisition First
                          </span>
                        )}
                        <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-subtle text-ink-secondary border border-hairline">
                          {typeMeta?.shortLabel ?? step.itemType}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-ink">{step.title}</p>
                      <p className="text-xs text-ink-secondary leading-relaxed">{step.notes}</p>

                      {/* Clear Consultant Assignment Row */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-md bg-pine-soft text-pine border border-pine/20">
                          <UserCheck className="w-3.5 h-3.5 shrink-0" />
                          <span>Assigned Consultant:</span>
                          <span>{leadLabel}</span>
                        </span>

                        {engagedFirm ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md bg-canvas border border-hairline text-ink">
                            <CheckCircle2 className="w-3 h-3 text-pine" />
                            {engagedFirm}
                          </span>
                        ) : (
                          onOpenMatching && (
                            <button
                              type="button"
                              onClick={onOpenMatching}
                              className="text-[11px] font-medium text-pine hover:underline"
                            >
                              Find / Match {leadMeta?.shortLabel ?? leadLabel} →
                            </button>
                          )
                        )}

                        {step.supportingCategories && step.supportingCategories.length > 0 && (
                          <span className="text-[11px] text-ink-muted">
                            Supporting:{" "}
                            {step.supportingCategories
                              .map((c) => SERVICE_CATEGORIES[c]?.shortLabel ?? c)
                              .join(", ")}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={seedingPhase || isAddingThis}
                        onClick={() => handleSeedPhase(step.title)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-surface border border-pine/40 text-pine hover:bg-pine hover:text-white transition-colors disabled:opacity-50"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {isAddingThis ? "Adding..." : "Add Step"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
        );
      })()}

      {/* Draws, Change Orders, RFIs, Phase-Gate Sign-Offs & Phase 6 PM Handover */}
      <DevelopmentOpsPanels
        project={project}
        onRefresh={onRefresh}
        actorRole={actorRole}
        actorName={resolvedActorName}
      />
    </div>
  );
}
