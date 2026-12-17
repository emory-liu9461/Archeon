"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FolderLock,
  Lock,
  MapPin,
  Plus,
  Send,
  ShieldCheck,
  Star,
  Upload,
} from "lucide-react";
import {
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LIST,
  formatCurrency,
  formatDate,
  parseJsonArray,
  type ServiceCategory,
} from "@/lib/constants";
import {
  SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES,
  getProviderFileChecklist,
  isServiceProviderUploadDoc,
  parseProviderRequestedChecklist,
  type DocumentType,
} from "@/lib/information-exchange";
import { CategoryTag, StatusBadge } from "@/components/ui";
import type {
  SerializedMatchResult,
  SerializedProject,
  SerializedRequirement,
} from "./types";

interface MatchingTabProps {
  project: SerializedProject;
  matchesByRequirement: Record<string, SerializedMatchResult[]>;
  initialRequirementId?: string | null;
  onRefresh: () => Promise<void>;
  onOpenBidsForRequirement: (requirementId: string) => void;
  onOpenDataRoom?: (opts: {
    category: ServiceCategory;
    docType?: DocumentType;
    editDocId?: string;
  }) => void;
}

export function MatchingTab({
  project,
  matchesByRequirement,
  initialRequirementId,
  onRefresh,
  onOpenBidsForRequirement,
  onOpenDataRoom,
}: MatchingTabProps) {
  const [selectedReqId, setSelectedReqId] = useState<string>(
    initialRequirementId || project.requirements[0]?.id || ""
  );

  useEffect(() => {
    if (initialRequirementId) {
      setSelectedReqId(initialRequirementId);
    }
  }, [initialRequirementId]);
  const [rfpNote, setRfpNote] = useState("");
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [batchSending, setBatchSending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [expandedProviderId, setExpandedProviderId] = useState<string | null>(null);
  const [sharingDocId, setSharingDocId] = useState<string | null>(null);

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

  const selectedCategory = selectedReq?.category as ServiceCategory | undefined;
  const selectedRoleLabel = selectedCategory
    ? SERVICE_CATEGORIES[selectedCategory]?.shortLabel ?? selectedCategory
    : "";
  const fileChecklist = selectedCategory
    ? getProviderFileChecklist(
        selectedCategory,
        project.documents ?? [],
        project.defaultFileAccess || "DISCIPLINE_SCOPED",
        project.dealType
      )
    : [];
  const sharedChecklistCount = fileChecklist.filter((i) => i.state === "SHARED").length;

  async function quickShareWithRole(docId: string, category: ServiceCategory) {
    const doc = (project.documents ?? []).find((d) => d.id === docId);
    if (!doc) return;
    setSharingDocId(docId);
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
      setSharingDocId(null);
    }
  }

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
            <p className="text-xs font-semibold text-ink">Add Service Role</p>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
            >
              {SERVICE_CATEGORY_LIST.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.shortLabel}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-ink-muted leading-snug">
              {SERVICE_CATEGORIES[newCategory as ServiceCategory]?.detailLabel}
            </p>
            <input
              required
              placeholder="Specific scope title (e.g., Ontario OLS Survey)"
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

        <div className="space-y-1.5">
          {project.requirements.map((req) => {
            const active = selectedReq?.id === req.id;
            const matchCount = (matchesByRequirement[req.id] ?? []).length;
            const catMeta = SERVICE_CATEGORIES[req.category as ServiceCategory];
            return (
              <button
                key={req.id}
                type="button"
                onClick={() => {
                  setSelectedReqId(req.id);
                  setFeedback(null);
                }}
                className={`w-full text-left px-3.5 py-3 rounded-lg border transition-all flex items-center justify-between gap-3 ${
                  active
                    ? "bg-surface border-pine ring-1 ring-pine shadow-xs"
                    : "bg-surface/80 border-hairline hover:border-border-strong"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">
                    {catMeta?.shortLabel ?? req.category}
                  </p>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    {matchCount} match{matchCount === 1 ? "" : "es"}
                    {req.bids.length > 0 ? ` · ${req.bids.length} bid${req.bids.length === 1 ? "" : "s"}` : ""}
                  </p>
                </div>
                <StatusBadge status={req.status} />
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right pane: Selected Service Requirement & Ranked Matched Providers */}
      <div className="lg:col-span-8 space-y-5">
        {selectedReq && (
          <>
            {/* Requirement Brief Card (Detailed view when list item is clicked) */}
            <div className="arch-card rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryTag category={selectedReq.category} />
                    <StatusBadge status={selectedReq.status} />
                    <StatusBadge status={selectedReq.priority} showDot={false} />
                  </div>
                  <h3 className="text-lg font-semibold text-ink">{selectedReq.title}</h3>
                  <p className="text-xs text-ink-muted">
                    {SERVICE_CATEGORIES[selectedReq.category as ServiceCategory]?.detailLabel}
                  </p>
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

              {/* Suggested / Provider-Confirmed Files to Share with this Service Provider Role */}
              {selectedCategory && fileChecklist.length > 0 && (() => {
                const providerChecklist = parseProviderRequestedChecklist(
                  selectedReq.providerRequestedChecklist
                );
                const neededSet = providerChecklist
                  ? new Set(providerChecklist.neededDocTypes)
                  : null;
                const activeChecklist = neededSet
                  ? fileChecklist.filter((i) => neededSet.has(i.meta.type))
                  : fileChecklist;
                const ownerItems = activeChecklist.filter(
                  (i) => !isServiceProviderUploadDoc(i.meta.type)
                );
                const providerItems = activeChecklist.filter((i) =>
                  isServiceProviderUploadDoc(i.meta.type)
                );
                const ownerSharedCount = ownerItems.filter((i) => i.state === "SHARED").length;

                return (
                  <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <FolderLock className="w-3.5 h-3.5 text-pine shrink-0" />
                        <span className="text-xs font-semibold text-ink">
                          Files to Upload &amp; Share for {selectedRoleLabel}
                        </span>
                        <span
                          className={`font-mono text-[11px] px-2 py-0.5 rounded font-medium ${
                            ownerSharedCount === ownerItems.length
                              ? "bg-pine-soft text-pine"
                              : "bg-brass-soft text-brass"
                          }`}
                        >
                          {ownerSharedCount}/{ownerItems.length} owner files ready
                        </span>
                        {providerChecklist ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-pine-soft text-pine">
                            Sent by {providerChecklist.sentByFirm}
                          </span>
                        ) : (
                          <span className="text-[10px] text-ink-muted">
                            Suggested (provider can mark Needed / Not Needed)
                          </span>
                        )}
                      </div>
                      {onOpenDataRoom && (
                        <button
                          type="button"
                          onClick={() => onOpenDataRoom({ category: selectedCategory })}
                          className="text-[11px] font-medium text-pine hover:underline"
                        >
                          Manage in Vault →
                        </button>
                      )}
                    </div>

                    {/* Section 1: Project Owner Files to Upload */}
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-mono uppercase tracking-wider text-pine font-semibold">
                        1. Project Owner Files to Upload ({ownerSharedCount}/{ownerItems.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {ownerItems.map((item) => {
                          if (item.state === "SHARED") {
                            return (
                              <span
                                key={item.meta.type}
                                title={item.reasonHint}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-pine-soft/80 text-pine border border-[#c3dad2]"
                              >
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>{item.meta.shortLabel}</span>
                              </span>
                            );
                          }

                          if (item.state === "RESTRICTED" && item.docId) {
                            return (
                              <button
                                key={item.meta.type}
                                type="button"
                                disabled={sharingDocId === item.docId}
                                onClick={() => quickShareWithRole(item.docId!, selectedCategory)}
                                title={`${item.reasonHint} — click to share with ${selectedRoleLabel}`}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-brass-soft text-brass border border-[#e4d3b3] hover:bg-[#efe3cd] transition-colors"
                              >
                                <Lock className="w-3 h-3 shrink-0" />
                                <span>{item.meta.shortLabel}</span>
                                <span className="underline font-semibold">
                                  {sharingDocId === item.docId ? "Sharing..." : "Share"}
                                </span>
                              </button>
                            );
                          }

                          return (
                            <button
                              key={item.meta.type}
                              type="button"
                              onClick={() =>
                                onOpenDataRoom?.({
                                  category: selectedCategory,
                                  docType: item.meta.type,
                                  editDocId: item.state === "REQUESTED" ? item.docId : undefined,
                                })
                              }
                              title={`${item.meta.description} (${item.reasonHint})`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-surface text-ink-secondary border border-dashed border-border-strong hover:border-pine hover:text-pine transition-colors"
                            >
                              <Upload className="w-3 h-3 shrink-0 text-brass" />
                              <span>{item.meta.shortLabel}</span>
                              <span className="text-[10px] font-semibold text-pine">
                                {item.state === "REQUESTED" ? "Provide" : "+ Upload"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Section 2: Service Provider Files to Upload */}
                    {providerItems.length > 0 && (
                      <div className="pt-2 border-t border-hairline/70 space-y-1.5">
                        <p className="text-[10px] font-mono uppercase tracking-wider text-brass font-semibold">
                          2. Service Provider Files to Upload (Auto-Routed to {selectedRoleLabel})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {providerItems.map((item) => {
                            const producerCat =
                              SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES[item.meta.type];
                            const producerLabel = producerCat
                              ? SERVICE_CATEGORIES[producerCat]?.shortLabel ?? producerCat
                              : "Provider";
                            const uploaded = item.state === "SHARED";
                            return (
                              <span
                                key={item.meta.type}
                                title={item.meta.description}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border ${
                                  uploaded
                                    ? "bg-pine-soft/80 text-pine border-[#c3dad2]"
                                    : "bg-surface text-ink-secondary border-hairline"
                                }`}
                              >
                                {uploaded ? (
                                  <CheckCircle2 className="w-3 h-3 shrink-0 text-pine" />
                                ) : (
                                  <Clock className="w-3 h-3 shrink-0 text-brass" />
                                )}
                                <span>{item.meta.shortLabel}</span>
                                <span className="text-[10px] text-ink-muted">
                                  ({producerLabel}: {uploaded ? "Uploaded" : "Pending"})
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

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
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-ink">
                  Matched Canadian Providers ({matches.length})
                </h4>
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
                  const isExpanded = expandedProviderId === m.provider.id;
                  const availabilityDot =
                    m.provider.availability === "AVAILABLE"
                      ? "bg-pine"
                      : m.provider.availability === "LIMITED"
                        ? "bg-brass"
                        : "bg-[#a63a2b]";

                  return (
                    <article
                      key={m.provider.id}
                      className={`arch-card arch-card-hover rounded-xl p-5 space-y-4 ${
                        isAwardedProvider ? "border-pine ring-1 ring-pine" : ""
                      }`}
                    >
                      {/* Band 1: Hero Provider Name + Primary CTA */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h5 className="text-lg font-semibold text-ink tracking-tight leading-snug">
                              {m.provider.name}
                            </h5>
                            {m.provider.verified && (
                              <ShieldCheck
                                className="w-4 h-4 text-pine shrink-0"
                                aria-label="Verified provider"
                              />
                            )}
                            {isAwardedProvider && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-pine text-white">
                                <Award className="w-3 h-3" />
                                Awarded
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {m.provider.hqCity}, {m.provider.hqRegion}
                            </span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 text-ink-secondary font-medium">
                              <Star className="w-3 h-3 text-brass fill-brass" />
                              {m.provider.rating.toFixed(1)}
                            </span>
                            <span>({m.provider.completedDeals} deals)</span>
                          </p>
                        </div>

                        <div className="shrink-0">
                          {isAwardedProvider ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine-soft text-pine">
                              <Check className="w-3.5 h-3.5" />
                              On Deal Team
                            </span>
                          ) : m.hasBid ? (
                            <button
                              type="button"
                              onClick={() => onOpenBidsForRequirement(selectedReq.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-brass-soft text-brass border border-[#e4d3b3] hover:bg-[#efe3cd] transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                              View Bid
                            </button>
                          ) : m.alreadyInvited ? (
                            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-subtle text-ink-secondary border border-hairline">
                              <Check className="w-3.5 h-3.5 text-pine" />
                              Connected
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={sendingId === m.provider.id || selectedReq.status === "AWARDED"}
                              onClick={() => sendRfp([m.provider.id], m.provider.id)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50 transition-colors shadow-xs"
                            >
                              <Send className="w-3.5 h-3.5" />
                              {sendingId === m.provider.id ? "Sending..." : "Invite to Bid"}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Band 2: Highlighted Key Terms (Price, Speed, Match) */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3.5 rounded-lg bg-canvas border border-hairline">
                        <div className="sm:col-span-6 min-w-0">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                            {selectedReq.category === "LENDER" ? "Indicative Terms" : "Indicative Fee"}
                          </span>
                          <span className="mt-0.5 text-sm font-mono font-semibold text-ink block truncate" title={m.provider.typicalFeeRange}>
                            {m.provider.typicalFeeRange}
                          </span>
                        </div>

                        <div className="sm:col-span-3 sm:border-l sm:border-hairline sm:pl-3.5">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                            Speed
                          </span>
                          <span className="mt-0.5 text-sm font-mono font-semibold text-ink inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-ink-muted" />~
                            {m.provider.typicalTurnaroundDays} days
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${availabilityDot}`}
                              title={m.provider.availability}
                            />
                          </span>
                        </div>

                        <div className="sm:col-span-3 sm:border-l sm:border-hairline sm:pl-3.5">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                            Match
                          </span>
                          <div className="mt-0.5 flex items-baseline gap-1.5">
                            <span
                              className={`text-sm font-mono font-bold tabular-nums ${
                                m.score >= 85 ? "text-pine" : "text-brass"
                              }`}
                            >
                              {m.score}%
                            </span>
                            <span className="text-[11px] text-ink-muted">
                              {m.score >= 85 ? "Strong fit" : m.score >= 70 ? "Good fit" : "Partial"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Band 3: Why They Match Tags + Optional Details Disclosure */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {m.reasons.slice(0, 3).map((r) => (
                            <span
                              key={r}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pine-soft/75 text-pine text-[11px] font-medium"
                            >
                              <Check className="w-3 h-3 shrink-0" />
                              {r}
                            </span>
                          ))}
                          {m.caveats.slice(0, 1).map((c) => (
                            <span
                              key={c}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brass-soft text-brass text-[11px] font-medium"
                            >
                              <AlertCircle className="w-3 h-3 shrink-0" />
                              {c}
                            </span>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedProviderId(isExpanded ? null : m.provider.id)
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink transition-colors shrink-0"
                        >
                          <span>{isExpanded ? "Less" : "Details"}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {/* Optional Expandable Details (Score Breakdown, Bio, Credentials) */}
                      {isExpanded && (
                        <div className="pt-3.5 border-t border-hairline space-y-3 text-xs">
                          <p className="text-ink-secondary leading-relaxed">{m.provider.tagline}</p>

                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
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

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted pt-1">
                            <span>
                              Lead: <strong className="text-ink font-medium">{m.provider.contactName}</strong> ·{" "}
                              Appetite: {formatCurrency(m.provider.minDealSize, "CAD", true)}–
                              {formatCurrency(m.provider.maxDealSize, "CAD", true)} · Serves{" "}
                              {regions.includes("ALL_CA") ? "National Canada" : regions.join(", ")}
                            </span>
                            {credentials.length > 0 && (
                              <div className="flex flex-wrap gap-1">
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
                          </div>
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
