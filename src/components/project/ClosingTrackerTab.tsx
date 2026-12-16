"use client";

import { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Mail,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import {
  PHASE_LABELS,
  daysUntil,
  formatCurrency,
  formatDate,
  type MilestonePhase,
} from "@/lib/constants";
import { CategoryTag, StatusBadge } from "@/components/ui";
import type { SerializedProject } from "./types";

interface ClosingTrackerTabProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
}

const MILESTONE_STATUSES = [
  "PENDING",
  "IN_PROGRESS",
  "IN_REVIEW",
  "COMPLETED",
  "BLOCKED",
] as const;

const PHASE_ORDER: MilestonePhase[] = [
  "FINANCING",
  "LEGAL_TITLE",
  "VALUATION_TECHNICAL",
  "ENTITLEMENTS_PLANNING",
  "CLOSING",
];

export function ClosingTrackerTab({ project, onRefresh }: ClosingTrackerTabProps) {
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [msTitle, setMsTitle] = useState("");
  const [msPhase, setMsPhase] = useState<MilestonePhase>("VALUATION_TECHNICAL");
  const [msOwner, setMsOwner] = useState(project.sponsorName);
  const [msDueDate, setMsDueDate] = useState(
    project.targetCloseDate.split("T")[0]
  );
  const [msNotes, setMsNotes] = useState("");
  const [savingMs, setSavingMs] = useState(false);

  // Deal Room Notes
  const [noteContent, setNoteContent] = useState("");
  const [postingNote, setPostingNote] = useState(false);

  const awardedRequirements = project.requirements.filter(
    (r) => r.status === "AWARDED"
  );
  const engagedTeam = awardedRequirements.map((req) => {
    const winningBid = req.bids.find(
      (b) => b.id === req.awardedBidId || b.status === "AWARDED"
    );
    return { req, winningBid };
  });

  const completedMilestones = project.milestones.filter(
    (m) => m.status === "COMPLETED"
  ).length;
  const totalMilestones = project.milestones.length;
  const totalReqs = project.requirements.length;
  const readiness =
    totalReqs + totalMilestones > 0
      ? Math.round(
          ((awardedRequirements.length + completedMilestones) /
            (totalReqs + totalMilestones)) *
            100
        )
      : 0;
  const daysLeft = daysUntil(project.targetCloseDate);

  async function updateMilestoneStatus(id: string, status: string) {
    setUpdatingId(id);
    try {
      await fetch(`/api/milestones/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      await onRefresh();
    } finally {
      setUpdatingId(null);
    }
  }

  async function deleteMilestone(id: string) {
    setUpdatingId(id);
    try {
      await fetch(`/api/milestones/${id}`, { method: "DELETE" });
      await onRefresh();
    } finally {
      setUpdatingId(null);
    }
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
        }),
      });
      if (res.ok) {
        setMsTitle("");
        setMsNotes("");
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
      {/* Closing Readiness Summary */}
      <section className="arch-card rounded-xl p-6 grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
        <div className="md:col-span-2 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono uppercase tracking-wider text-pine font-medium">
              Closing Readiness Index
            </span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {readiness}% Complete
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-subtle overflow-hidden">
            <div
              className="h-full rounded-full bg-pine transition-all duration-300"
              style={{ width: `${Math.max(5, readiness)}%` }}
            />
          </div>
          <p className="text-xs text-ink-secondary">
            {awardedRequirements.length} of {totalReqs} service mandates awarded ·{" "}
            {completedMilestones} of {totalMilestones} due diligence & closing milestones cleared.
          </p>
        </div>

        <div className="border-t md:border-t-0 md:border-l border-hairline pt-4 md:pt-0 md:pl-6">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">Target Closing Date</p>
          <p className="mt-1 text-base font-semibold text-ink">
            {formatDate(project.targetCloseDate)}
          </p>
          <p className="text-xs font-mono text-pine">
            {daysLeft > 0 ? `${daysLeft} days remaining` : "Closing window reached"}
          </p>
        </div>

        <div className="border-t md:border-t-0 md:border-l border-hairline pt-4 md:pt-0 md:pl-6">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">Engaged Advisory Fees</p>
          <p className="mt-1 text-base font-mono font-semibold tabular-nums text-ink">
            {formatCurrency(
              engagedTeam.reduce((sum, t) => sum + (t.winningBid?.feeAmount ?? 0), 0),
              "CAD"
            )}
          </p>
          <p className="text-xs text-ink-secondary">Committed third-party retainers</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Engaged Deal Team + Milestones */}
        <div className="lg:col-span-8 space-y-6">
          {/* Engaged Deal Team Roster */}
          <section className="arch-card rounded-xl overflow-hidden">
            <div className="p-5 border-b border-hairline flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-pine" />
                <h3 className="text-sm font-semibold text-ink">
                  Engaged Deal Team ({engagedTeam.length})
                </h3>
              </div>
              <span className="text-xs text-ink-muted">
                Awarded firms automatically appear here
              </span>
            </div>

            {engagedTeam.length === 0 ? (
              <div className="p-6 text-sm text-ink-secondary">
                No service providers awarded yet. Compare bids and award mandates to assemble your deal team.
              </div>
            ) : (
              <div className="divide-y divide-hairline">
                {engagedTeam.map(({ req, winningBid }) => (
                  <div
                    key={req.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <CategoryTag category={req.category} />
                        <span className="text-sm font-semibold text-ink">
                          {winningBid?.provider.name ?? "Awarded Provider"}
                        </span>
                      </div>
                      <p className="text-xs text-ink-secondary">
                        {req.title} · Lead: {winningBid?.leadContact ?? "—"}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs shrink-0">
                      <div className="text-right font-mono">
                        {req.category === "LENDER" && winningBid ? (
                          <>
                            <p className="font-semibold text-ink">
                              {formatCurrency(winningBid.loanAmount, "CAD", true)} @{" "}
                              {winningBid.interestRate?.toFixed(2)}%
                            </p>
                            <p className="text-[11px] text-ink-muted">{winningBid.rateSpread}</p>
                          </>
                        ) : winningBid?.feeAmount ? (
                          <>
                            <p className="font-semibold text-ink">
                              {formatCurrency(winningBid.feeAmount, "CAD")}
                            </p>
                            <p className="text-[11px] text-ink-muted">
                              {winningBid.turnaroundDays}d SLA
                            </p>
                          </>
                        ) : null}
                      </div>
                      {winningBid?.provider.contactEmail && (
                        <a
                          href={`mailto:${winningBid.provider.contactEmail}`}
                          className="p-2 rounded-md border border-hairline text-ink-secondary hover:text-pine hover:border-pine transition-colors"
                          title={`Email ${winningBid.provider.contactEmail}`}
                        >
                          <Mail className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Due Diligence & Closing Milestones */}
          <section className="arch-card rounded-xl overflow-hidden">
            <div className="p-5 border-b border-hairline flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-pine" />
                <h3 className="text-sm font-semibold text-ink">
                  Due Diligence & Closing Milestones ({completedMilestones}/{totalMilestones})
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
                    placeholder="Milestone title (e.g., Obtain City of Toronto Zoning Certificate)"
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
                <input
                  placeholder="Deliverable notes (optional)"
                  value={msNotes}
                  onChange={(e) => setMsNotes(e.target.value)}
                  className="px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                />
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
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-sm font-medium ${
                                  ms.status === "COMPLETED"
                                    ? "line-through text-ink-muted"
                                    : "text-ink"
                                }`}
                              >
                                {ms.title}
                              </span>
                            </div>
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
                              disabled={updatingId === ms.id}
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
                              disabled={updatingId === ms.id}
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

        {/* Right 4 cols: Deal Room Activity Feed */}
        <aside className="lg:col-span-4 arch-card rounded-xl overflow-hidden">
          <div className="p-5 border-b border-hairline flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-pine" />
            <h3 className="text-sm font-semibold text-ink">Deal Room Activity Log</h3>
          </div>

          <form onSubmit={handlePostNote} className="p-4 border-b border-hairline bg-canvas/60 space-y-2.5">
            <textarea
              rows={2}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Post a closing update, reliance letter request, or team note..."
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
              <p className="p-5 text-xs text-ink-muted">No deal room activity recorded yet.</p>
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
