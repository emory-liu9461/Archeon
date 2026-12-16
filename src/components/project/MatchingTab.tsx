"use client";

import { useState } from "react";
import {
  AlertCircle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  Send,
  ShieldCheck,
  Star,
} from "lucide-react";
import {
  SERVICE_CATEGORY_LIST,
  formatCurrency,
  formatDate,
  parseJsonArray,
} from "@/lib/constants";
import { CategoryTag, MatchScorePill, StatusBadge } from "@/components/ui";
import type {
  SerializedMatchResult,
  SerializedProject,
  SerializedRequirement,
} from "./types";

interface MatchingTabProps {
  project: SerializedProject;
  matchesByRequirement: Record<string, SerializedMatchResult[]>;
  onRefresh: () => Promise<void>;
  onOpenBidsForRequirement: (requirementId: string) => void;
}

export function MatchingTab({
  project,
  matchesByRequirement,
  onRefresh,
  onOpenBidsForRequirement,
}: MatchingTabProps) {
  const [selectedReqId, setSelectedReqId] = useState<string>(
    project.requirements[0]?.id ?? ""
  );
  const [rfpNote, setRfpNote] = useState("");
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [batchSending, setBatchSending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add custom service modal inline state
  const [showAddService, setShowAddService] = useState(false);
  const [newCategory, setNewCategory] = useState("SURVEYOR");
  const [newTitle, setNewTitle] = useState("");
  const [newScope, setNewScope] = useState("");
  const [newBudget, setNewBudget] = useState("");
  const [addingReq, setAddingReq] = useState(false);

  const selectedReq: SerializedRequirement | undefined =
    project.requirements.find((r) => r.id === selectedReqId) ?? project.requirements[0];

  const matches = selectedReq ? matchesByRequirement[selectedReq.id] ?? [] : [];
  const uninvitedStrongMatches = matches.filter(
    (m) => !m.alreadyInvited && !m.hasBid && m.score >= 70
  );

  async function sendRfp(providerIds: string[], singleProviderId?: string) {
    if (!selectedReq || providerIds.length === 0) return;
    setFeedback(null);
    if (singleProviderId) setSendingId(singleProviderId);
    else setBatchSending(true);

    const matchScores: Record<string, number> = {};
    for (const m of matches) {
      if (providerIds.includes(m.provider.id)) {
        matchScores[m.provider.id] = m.score;
      }
    }

    try {
      const res = await fetch("/api/rfps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requirementId: selectedReq.id,
          providerIds,
          message: rfpNote.trim() || undefined,
          matchScores,
        }),
      });
      if (res.ok) {
        setFeedback(
          providerIds.length === 1
            ? "RFP invitation dispatched — provider can now submit a bid from the Provider Portal."
            : `Dispatched ${providerIds.length} RFP invitations to top matched Canadian firms.`
        );
        setRfpNote("");
        await onRefresh();
      }
    } finally {
      setSendingId(null);
      setBatchSending(false);
    }
  }

  async function handleAddRequirement(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || !newScope.trim()) return;
    setAddingReq(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/requirements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: newCategory,
          title: newTitle.trim(),
          priority: "RECOMMENDED",
          scopeSummary: newScope.trim(),
          targetBudget: newBudget ? Number(newBudget) : null,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setShowAddService(false);
        setNewTitle("");
        setNewScope("");
        setNewBudget("");
        await onRefresh();
        if (data.requirement?.id) {
          setSelectedReqId(data.requirement.id);
        }
      }
    } finally {
      setAddingReq(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left rail: Ancillary Service Blueprint Checklist */}
      <aside className="lg:col-span-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink">Ancillary Service Blueprint</h2>
            <p className="text-xs text-ink-muted">
              {project.requirements.filter((r) => r.status === "AWARDED").length} of{" "}
              {project.requirements.length} mandates awarded
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddService((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-md bg-surface border border-hairline hover:border-border-strong text-ink"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Service
          </button>
        </div>

        {showAddService && (
          <form
            onSubmit={handleAddRequirement}
            className="arch-card rounded-lg p-4 space-y-3 bg-surface"
          >
            <p className="text-xs font-semibold text-ink">Add Ancillary Service Line</p>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
            >
              {SERVICE_CATEGORY_LIST.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="Mandate title (e.g., Ontario OLS Survey)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
            />
            <textarea
              required
              rows={2}
              placeholder="Scope of work and deliverable requirements..."
              value={newScope}
              onChange={(e) => setNewScope(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
            />
            <input
              type="number"
              placeholder="Target fee budget (CAD, optional)"
              value={newBudget}
              onChange={(e) => setNewBudget(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-hairline bg-canvas text-ink"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddService(false)}
                className="px-2.5 py-1 text-xs text-ink-secondary hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={addingReq}
                className="px-3 py-1 text-xs font-medium rounded bg-pine text-white hover:bg-pine-hover"
              >
                {addingReq ? "Adding..." : "Add to Deal"}
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {project.requirements.map((req) => {
            const active = selectedReq?.id === req.id;
            const matchCount = (matchesByRequirement[req.id] ?? []).length;
            const activeBids = req.bids.filter((b) => b.status !== "DECLINED").length;
            return (
              <button
                key={req.id}
                type="button"
                onClick={() => {
                  setSelectedReqId(req.id);
                  setFeedback(null);
                }}
                className={`w-full text-left p-3.5 rounded-lg border transition-all ${
                  active
                    ? "bg-surface border-pine ring-1 ring-pine shadow-xs"
                    : "bg-surface/80 border-hairline hover:border-border-strong"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <CategoryTag category={req.category} />
                  <StatusBadge status={req.status} />
                </div>
                <p className="text-sm font-semibold text-ink leading-snug">{req.title}</p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-ink-muted">
                  <span className="font-medium text-pine">{matchCount} match this profile</span>
                  <span className="font-mono">
                    {req.invitations.length} connected · {activeBids} bid{activeBids === 1 ? "" : "s"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right pane: Selected Service Requirement & Ranked Matched Providers */}
      <div className="lg:col-span-8 space-y-5">
        {selectedReq && (
          <>
            {/* Requirement Brief Card */}
            <div className="arch-card rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryTag category={selectedReq.category} />
                    <StatusBadge status={selectedReq.status} />
                    <StatusBadge status={selectedReq.priority} showDot={false} />
                  </div>
                  <h3 className="text-lg font-semibold text-ink">{selectedReq.title}</h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {selectedReq.bids.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenBidsForRequirement(selectedReq.id)}
                      className="px-3.5 py-2 rounded-md text-xs font-semibold bg-brass-soft text-brass border border-[#e4d3b3] hover:bg-[#efe3cd] transition-colors"
                    >
                      Compare {selectedReq.bids.length} Bid{selectedReq.bids.length === 1 ? "" : "s"}
                    </button>
                  )}
                  {selectedReq.status !== "AWARDED" && uninvitedStrongMatches.length > 0 && (
                    <button
                      type="button"
                      disabled={batchSending}
                      onClick={() =>
                        sendRfp(
                          uninvitedStrongMatches.slice(0, 3).map((m) => m.provider.id)
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50 transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {batchSending
                        ? "Dispatching..."
                        : `Invite Top ${Math.min(3, uninvitedStrongMatches.length)} Matches`}
                    </button>
                  )}
                </div>
              </div>

              <p className="text-sm text-ink-secondary leading-relaxed">
                {selectedReq.scopeSummary}
              </p>

              <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-hairline text-xs text-ink-secondary">
                {selectedReq.targetBudget && (
                  <span>
                    Target Fee Budget:{" "}
                    <strong className="font-mono text-ink">
                      {formatCurrency(selectedReq.targetBudget, "CAD")}
                    </strong>
                  </span>
                )}
                <span>
                  Target Delivery:{" "}
                  <strong className="text-ink">{formatDate(selectedReq.dueDate)}</strong>
                </span>
                <span>
                  RFPs Sent: <strong className="font-mono text-ink">{selectedReq.invitations.length}</strong>
                </span>
              </div>

              {/* Optional RFP custom note */}
              {selectedReq.status !== "AWARDED" && (
                <div className="pt-1">
                  <label htmlFor="rfp-custom-note" className="block text-[11px] font-medium text-ink-muted mb-1">
                    Optional RFP Scope Note (included with next invite)
                  </label>
                  <input
                    id="rfp-custom-note"
                    value={rfpNote}
                    onChange={(e) => setRfpNote(e.target.value)}
                    placeholder="e.g., Please confirm availability for site walkthrough next week and CMHC panel status..."
                    className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
                  />
                </div>
              )}

              {feedback && (
                <div className="flex items-center gap-2 text-xs text-pine bg-pine-soft px-3.5 py-2.5 rounded-md border border-[#c3dad2]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}
            </div>

            {/* Matched Providers List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-ink">
                  Ranked Canadian Provider Matches ({matches.length})
                </h4>
                <span className="text-xs text-ink-muted">
                  Scored on Asset Fit · Size Appetite · {project.region} Coverage · Track Record · SLA
                </span>
              </div>

              {matches.length === 0 ? (
                <div className="arch-card rounded-xl p-8 text-center text-sm text-ink-secondary">
                  No providers currently registered for this discipline. You can onboard one in the Provider Directory.
                </div>
              ) : (
                matches.map((m) => {
                  const credentials = parseJsonArray(m.provider.credentials);
                  const regions = parseJsonArray(m.provider.regionsServed);
                  const isAwardedProvider =
                    selectedReq.status === "AWARDED" &&
                    selectedReq.bids.some(
                      (b) => b.providerId === m.provider.id && b.status === "AWARDED"
                    );

                  return (
                    <article
                      key={m.provider.id}
                      className={`arch-card rounded-xl p-5 space-y-4 ${
                        isAwardedProvider ? "border-pine ring-1 ring-pine" : ""
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <MatchScorePill score={m.score} />
                            <h5 className="text-base font-semibold text-ink">
                              {m.provider.name}
                            </h5>
                            {m.provider.verified && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-pine">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Verified
                              </span>
                            )}
                            {isAwardedProvider && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-pine text-white">
                                <Award className="w-3 h-3" />
                                Awarded
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-ink-secondary">{m.provider.tagline}</p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted pt-0.5">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" />
                              {m.provider.hqCity}, {m.provider.hqRegion} (Serves{" "}
                              {regions.includes("ALL_CA") ? "National Canada" : regions.join(", ")})
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Star className="w-3.5 h-3.5 text-brass fill-brass" />
                              {m.provider.rating.toFixed(1)} ({m.provider.completedDeals} deals)
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              ~{m.provider.typicalTurnaroundDays}d turnaround
                            </span>
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-end gap-2 shrink-0">
                          <StatusBadge status={m.provider.availability} />
                          {isAwardedProvider ? (
                            <span className="text-xs font-medium text-pine">Engaged on Deal Team</span>
                          ) : m.hasBid ? (
                            <button
                              type="button"
                              onClick={() => onOpenBidsForRequirement(selectedReq.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-brass-soft text-brass border border-[#e4d3b3] hover:bg-[#efe3cd]"
                            >
                              <Check className="w-3.5 h-3.5" />
                              View Submitted Bid
                            </button>
                          ) : m.alreadyInvited ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-subtle text-ink-secondary border border-hairline">
                              <Check className="w-3.5 h-3.5 text-pine" />
                              RFP Invited
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={sendingId === m.provider.id || selectedReq.status === "AWARDED"}
                              onClick={() => sendRfp([m.provider.id], m.provider.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50 transition-colors"
                            >
                              <Send className="w-3.5 h-3.5" />
                              {sendingId === m.provider.id ? "Sending..." : "Invite to Bid"}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Transparent Scoring Breakdown Bar */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3 border-t border-hairline">
                        {[
                          { label: "Asset & Deal", val: m.breakdown.assetClassScore, max: 25 },
                          { label: "Size Appetite", val: m.breakdown.dealSizeScore, max: 25 },
                          { label: `${project.region} Coverage`, val: m.breakdown.geographyScore, max: 20 },
                          { label: "Track Record", val: m.breakdown.trackRecordScore, max: 15 },
                          { label: "Turnaround", val: m.breakdown.turnaroundScore, max: 15 },
                        ].map((b) => (
                          <div key={b.label} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-ink-muted">{b.label}</span>
                              <span className="font-mono text-ink-secondary tabular-nums">
                                {b.val}/{b.max}
                              </span>
                            </div>
                            <div className="h-1 rounded-full bg-subtle overflow-hidden">
                              <div
                                className="h-full rounded-full bg-pine/80"
                                style={{ width: `${Math.round((b.val / b.max) * 100)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Explainable Reasons, Credentials & Appetite Footer */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {m.reasons.map((r) => (
                            <span
                              key={r}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-pine-soft/70 text-pine text-[11px]"
                            >
                              <Check className="w-3 h-3" />
                              {r}
                            </span>
                          ))}
                          {m.caveats.map((c) => (
                            <span
                              key={c}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-brass-soft text-brass text-[11px]"
                            >
                              <AlertCircle className="w-3 h-3" />
                              {c}
                            </span>
                          ))}
                        </div>
                        <div className="text-[11px] font-mono text-ink-secondary shrink-0">
                          {m.provider.typicalFeeRange} · {formatCurrency(m.provider.minDealSize, "CAD", true)}–
                          {formatCurrency(m.provider.maxDealSize, "CAD", true)}
                        </div>
                      </div>

                      {credentials.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-ink-muted">
                          <span className="font-medium text-ink-secondary">Lead: {m.provider.contactName}</span>
                          <span>·</span>
                          {credentials.map((cred) => (
                            <span
                              key={cred}
                              className="px-2 py-0.5 rounded bg-canvas border border-hairline text-ink-secondary"
                            >
                              {cred}
                            </span>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
