"use client";

import { useState } from "react";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Circle,
  Clock,
  HardHat,
  KeyRound,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { formatDate } from "@/lib/constants";
import { classifyProject, type ClosingPhase } from "@/lib/project-lifecycle";
import type { SerializedProject } from "./types";

interface PrePostCloseWorkflowPanelProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
}

const STEP_STATUSES = [
  { value: "PENDING", label: "Pending", cls: "bg-subtle text-ink-secondary" },
  { value: "IN_PROGRESS", label: "In Progress", cls: "bg-brass-soft text-brass" },
  { value: "DONE", label: "Done", cls: "bg-pine-soft text-pine" },
];

export function PrePostCloseWorkflowPanel({
  project,
  onRefresh,
}: PrePostCloseWorkflowPanelProps) {
  const classification = classifyProject(project);
  const [viewStage, setViewStage] = useState<ClosingPhase>(classification.closingPhase);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("DILIGENCE");
  const [ownerRole, setOwnerRole] = useState("PROJECT_OWNER");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");

  const allSteps = project.lifecycleSteps ?? [];
  const preSteps = allSteps.filter((s) => s.stage === "PRE_CLOSE");
  const postSteps = allSteps.filter((s) => s.stage === "POST_CLOSE");
  const activeSteps = viewStage === "PRE_CLOSE" ? preSteps : postSteps;

  const preDone = preSteps.filter((s) => s.status === "DONE").length;
  const postDone = postSteps.filter((s) => s.status === "DONE").length;
  const activeDone = activeSteps.filter((s) => s.status === "DONE").length;
  const activePct =
    activeSteps.length > 0 ? Math.round((activeDone / activeSteps.length) * 100) : 0;

  async function callLifecycle(
    method: "POST" | "PATCH" | "DELETE",
    body?: Record<string, unknown>,
    query = "",
    msg?: string
  ) {
    setBusy(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/lifecycle${query}`, {
        method,
        ...(body
          ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
          : {}),
      });
      if (res.ok) {
        if (msg) setFeedback(msg);
        await onRefresh();
        return true;
      }
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="arch-card rounded-xl p-5 sm:p-6 space-y-4">
      {/* Project Definition & Pre-Close / Post-Close Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-hairline pb-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded font-semibold ${
                classification.isNewBuildLand
                  ? "bg-brass-soft text-brass"
                  : "bg-pine-soft text-pine"
              }`}
            >
              {classification.isNewBuildLand ? (
                <HardHat className="w-3 h-3" />
              ) : (
                <Building2 className="w-3 h-3" />
              )}
              {classification.shortBadge}
            </span>
            <span
              className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded font-semibold ${
                classification.closingPhase === "POST_CLOSE"
                  ? "bg-pine text-white"
                  : "bg-subtle text-ink border border-hairline"
              }`}
            >
              Current Stage: {classification.closingBadge}
            </span>
          </div>
          <h2 className="text-base font-semibold text-ink">
            Pre-Close &amp; Post-Close Deal Lifecycle ({classification.assetBasis})
          </h2>
          <p className="text-xs text-ink-secondary leading-relaxed">{classification.summary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {classification.closingPhase === "PRE_CLOSE" ? (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const ok = await callLifecycle(
                  "POST",
                  { action: "set_closing_phase", closingPhase: "POST_CLOSE" },
                  "",
                  "Deal closed — transitioned to Post-Close workflow & Actual Capital Stack."
                );
                if (ok) setViewStage("POST_CLOSE");
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover shadow-xs"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Close Deal → Start Post-Close
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const ok = await callLifecycle(
                  "POST",
                  { action: "set_closing_phase", closingPhase: "PRE_CLOSE" },
                  "",
                  "Switched active stage back to Pre-Close."
                );
                if (ok) setViewStage("PRE_CLOSE");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-surface border border-hairline text-ink-secondary hover:text-ink"
            >
              Re-open Pre-Close Stage
            </button>
          )}
        </div>
      </div>

      {/* Stage Switcher Tabs: Pre-Close vs Post-Close */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setViewStage("PRE_CLOSE")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors flex items-center justify-between gap-3 ${
              viewStage === "PRE_CLOSE"
                ? "bg-pine text-white border-pine shadow-xs"
                : "bg-canvas text-ink-secondary border-hairline hover:text-ink"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Pre-Close Workflow
            </span>
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                viewStage === "PRE_CLOSE" ? "bg-white/20 text-white" : "bg-subtle text-ink"
              }`}
            >
              {preDone}/{preSteps.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewStage("POST_CLOSE")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors flex items-center justify-between gap-3 ${
              viewStage === "POST_CLOSE"
                ? "bg-pine text-white border-pine shadow-xs"
                : "bg-canvas text-ink-secondary border-hairline hover:text-ink"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              Post-Close Workflow
            </span>
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                viewStage === "POST_CLOSE" ? "bg-white/20 text-white" : "bg-subtle text-ink"
              }`}
            >
              {postDone}/{postSteps.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              callLifecycle(
                "POST",
                { action: "seed_stage", stage: viewStage },
                "",
                `Loaded standard Canadian ${viewStage === "PRE_CLOSE" ? "Pre-Close" : "Post-Close"} checklist for ${classification.shortBadge}.`
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-pine"
          >
            <Sparkles className="w-3.5 h-3.5 text-brass" />
            Load {viewStage === "PRE_CLOSE" ? "Pre-Close" : "Post-Close"} Checklist
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Step
          </button>
        </div>
      </div>

      {/* Stage Progress Bar */}
      {activeSteps.length > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-mono text-ink-muted">
            <span>
              {viewStage === "PRE_CLOSE" ? "Pre-Close" : "Post-Close"} Completion
            </span>
            <span className="text-pine font-semibold">{activePct}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-subtle overflow-hidden">
            <div
              className="h-full bg-pine transition-all duration-300"
              style={{ width: `${activePct}%` }}
            />
          </div>
        </div>
      )}

      {feedback && (
        <div className="rounded-lg bg-pine-soft px-3.5 py-2 text-xs text-pine flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* Add Step Form */}
      {showAdd && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await callLifecycle(
              "POST",
              {
                action: "create",
                stage: viewStage,
                title,
                category,
                ownerRole,
                dueDate: dueDate || null,
                notes,
              },
              "",
              `Added ${viewStage === "PRE_CLOSE" ? "Pre-Close" : "Post-Close"} step.`
            );
            if (ok) {
              setShowAdd(false);
              setTitle("");
              setNotes("");
            }
          }}
          className="rounded-lg bg-canvas border border-hairline p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs"
        >
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-ink-secondary mb-1">Step Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                viewStage === "PRE_CLOSE"
                  ? "e.g. Waive Financing & Due Diligence Conditions"
                  : "e.g. Send Tenant Notices of Attornment & Transfer Utilities"
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
            />
          </div>
          <div>
            <label className="block text-[11px] text-ink-secondary mb-1">Lead Role</label>
            <select
              value={ownerRole}
              onChange={(e) => setOwnerRole(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
            >
              <option value="PROJECT_OWNER">Project Owner</option>
              <option value="DEVELOPMENT_MANAGER">Development Manager</option>
              <option value="PROPERTY_MANAGER">Property Manager</option>
              <option value="LEGAL_COUNSEL">Real Estate Lawyer</option>
              <option value="LENDER">Lender</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-ink-secondary mb-1">Target Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
            />
          </div>
          <div className="sm:col-span-3">
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes or deliverable reference..."
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 rounded bg-pine text-white font-semibold"
            >
              Save Step
            </button>
          </div>
        </form>
      )}

      {/* Steps List */}
      {activeSteps.length === 0 ? (
        <p className="text-xs text-ink-muted py-4 text-center border border-dashed border-hairline rounded-lg">
          No {viewStage === "PRE_CLOSE" ? "Pre-Close" : "Post-Close"} steps yet. Click &ldquo;Load{" "}
          {viewStage === "PRE_CLOSE" ? "Pre-Close" : "Post-Close"} Checklist&rdquo; to populate
          tailored steps for <strong>{classification.shortBadge}</strong>.
        </p>
      ) : (
        <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface overflow-hidden">
          {activeSteps.map((step) => {
            const stMeta = STEP_STATUSES.find((s) => s.value === step.status) ?? STEP_STATUSES[0];
            return (
              <div
                key={step.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {step.status === "DONE" ? (
                    <CheckCircle2 className="w-4 h-4 text-pine mt-0.5 shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-ink-muted mt-0.5 shrink-0" />
                  )}
                  <div className="space-y-0.5 min-w-0">
                    <p
                      className={`text-xs sm:text-sm font-semibold ${
                        step.status === "DONE" ? "line-through text-ink-muted" : "text-ink"
                      }`}
                    >
                      {step.title}
                    </p>
                    {step.notes && <p className="text-[11px] text-ink-secondary">{step.notes}</p>}
                    <p className="text-[10px] font-mono text-ink-muted">
                      {step.category.replace(/_/g, " ")} · Lead: {step.ownerRole.replace(/_/g, " ")}
                      {step.dueDate ? ` · Due ${formatDate(step.dueDate)}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    aria-label={`Status for ${step.title}`}
                    value={step.status}
                    disabled={busy}
                    onChange={(e) =>
                      callLifecycle("PATCH", { stepId: step.id, status: e.target.value })
                    }
                    className={`text-[11px] font-semibold px-2 py-1 rounded border border-hairline ${stMeta.cls}`}
                  >
                    {STEP_STATUSES.map((s) => (
                      <option key={s.value} value={s.value} className="bg-surface text-ink">
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => callLifecycle("DELETE", undefined, `?stepId=${step.id}`)}
                    className="p-1 rounded text-ink-muted hover:text-[#a63026]"
                    title="Delete step"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
