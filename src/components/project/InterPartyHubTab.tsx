"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MessageSquare,
  Network,
  Send,
  Shield,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import {
  SERVICE_CATEGORIES,
  formatDate,
  parseJsonArray,
  type ServiceCategory,
} from "@/lib/constants";
import {
  INTERPARTY_ROUTING_RULES,
  PARTY_VISIBILITY_OPTIONS,
  formatCategoryNames,
  type PartyVisibilityMode,
} from "@/lib/interparty-routing";
import { CategoryTag, StatusBadge } from "@/components/ui";
import type { SerializedProject } from "./types";

interface InterPartyHubTabProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
}

interface ConnectedParty {
  providerId: string | null;
  firmName: string;
  category: string;
  contactName: string;
  contactEmail: string;
  status: string;
  isPm?: boolean;
}

export function InterPartyHubTab({ project, onRefresh }: InterPartyHubTabProps) {
  const [savingGovernance, setSavingGovernance] = useState(false);
  const [govFeedback, setGovFeedback] = useState<string | null>(null);

  // Property Manager inline assignment
  const [editingPm, setEditingPm] = useState(false);
  const [pmName, setPmName] = useState(project.propertyManagerName || "");
  const [pmContact, setPmContact] = useState(project.propertyManagerContact || "");
  const [pmEmail, setPmEmail] = useState(project.propertyManagerEmail || "");

  // Cross-party request / message composer
  const [showComposer, setShowComposer] = useState(false);
  const [requestType, setRequestType] = useState<"DOCUMENT_REQUEST" | "MESSAGE">("DOCUMENT_REQUEST");
  const [fromKey, setFromKey] = useState("OWNER");
  const [toKey, setToKey] = useState("");
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");
  const [requestedDocType, setRequestedDocType] = useState("QS_COSTING_REPORT");
  const [sendingRequest, setSendingRequest] = useState(false);
  const [fulfillingId, setFulfillingId] = useState<string | null>(null);

  // Build deduplicated roster of all related parties on this property
  const partyMap = new Map<string, ConnectedParty>();
  if (project.propertyManagerName) {
    partyMap.set("PM", {
      providerId: null,
      firmName: project.propertyManagerName,
      category: "PROPERTY_MANAGER",
      contactName: project.propertyManagerContact || "Assigned Property Manager",
      contactEmail: project.propertyManagerEmail || "",
      status: "ASSIGNED_PM",
      isPm: true,
    });
  }
  for (const req of project.requirements) {
    for (const b of req.bids) {
      const existing = partyMap.get(b.providerId);
      if (!existing || b.status === "AWARDED") {
        partyMap.set(b.providerId, {
          providerId: b.providerId,
          firmName: b.provider.name,
          category: req.category,
          contactName: b.provider.contactName,
          contactEmail: b.provider.contactEmail,
          status: b.status,
        });
      }
    }
    for (const inv of req.invitations) {
      if (!partyMap.has(inv.providerId)) {
        partyMap.set(inv.providerId, {
          providerId: inv.providerId,
          firmName: inv.provider.name,
          category: req.category,
          contactName: inv.provider.contactName,
          contactEmail: inv.provider.contactEmail,
          status: "INVITED",
        });
      }
    }
  }
  const relatedParties = Array.from(partyMap.values());

  async function updateGovernance(patch: Record<string, unknown>, message: string) {
    setSavingGovernance(true);
    setGovFeedback(null);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        await onRefresh();
        setGovFeedback(message);
      }
    } finally {
      setSavingGovernance(false);
    }
  }

  async function savePmAssignment(e: React.FormEvent) {
    e.preventDefault();
    await updateGovernance(
      {
        propertyManagerName: pmName,
        propertyManagerContact: pmContact,
        propertyManagerEmail: pmEmail,
      },
      "Property Manager assignment updated."
    );
    setEditingPm(false);
  }

  function openComposerFor(party: ConnectedParty, mode: "DOCUMENT_REQUEST" | "MESSAGE") {
    const key = party.isPm ? "PM" : `PROV:${party.providerId}`;
    setToKey(key);
    setRequestType(mode);
    setShowComposer(true);
    setSubject(
      mode === "DOCUMENT_REQUEST"
        ? `Request from ${project.sponsorName}: Deliverable / Update`
        : `Coordination Note — ${project.name}`
    );
  }

  async function handleSendInterParty(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim() || !details.trim()) return;
    setSendingRequest(true);
    try {
      // Resolve sender
      let fromRole = "PROJECT_OWNER";
      let fromCategory: string | null = null;
      let fromName = project.sponsorName;
      let fromProviderId: string | null = null;

      if (fromKey === "PM") {
        fromRole = "PROPERTY_MANAGER";
        fromCategory = "PROPERTY_MANAGER";
        fromName = project.propertyManagerName || "Property Manager";
      } else if (fromKey.startsWith("PROV:")) {
        const pid = fromKey.replace("PROV:", "");
        const found = relatedParties.find((p) => p.providerId === pid);
        if (found) {
          fromRole = "SERVICE_PROVIDER";
          fromCategory = found.category;
          fromName = found.firmName;
          fromProviderId = found.providerId;
        }
      }

      // Resolve recipient
      let toRole = "PROJECT_OWNER";
      let toCategory: string | null = null;
      let toName = project.sponsorName;
      let toProviderId: string | null = null;

      const effectiveToKey = toKey || (relatedParties[0]?.isPm ? "PM" : relatedParties[0]?.providerId ? `PROV:${relatedParties[0].providerId}` : "OWNER");
      if (effectiveToKey === "PM") {
        toRole = "PROPERTY_MANAGER";
        toCategory = "PROPERTY_MANAGER";
        toName = project.propertyManagerName || "Property Manager";
      } else if (effectiveToKey.startsWith("PROV:")) {
        const pid = effectiveToKey.replace("PROV:", "");
        const found = relatedParties.find((p) => p.providerId === pid);
        if (found) {
          toRole = "SERVICE_PROVIDER";
          toCategory = found.category;
          toName = found.firmName;
          toProviderId = found.providerId;
        }
      }

      const res = await fetch(`/api/projects/${project.id}/interparty`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestType,
          fromRole,
          fromCategory,
          fromName,
          fromProviderId,
          toRole,
          toCategory,
          toName,
          toProviderId,
          subject: subject.trim(),
          details: details.trim(),
          requestedDocType: requestType === "DOCUMENT_REQUEST" ? requestedDocType : null,
        }),
      });
      if (res.ok) {
        setShowComposer(false);
        setSubject("");
        setDetails("");
        await onRefresh();
      }
    } finally {
      setSendingRequest(false);
    }
  }

  async function markFulfilled(reqId: string) {
    setFulfillingId(reqId);
    try {
      await fetch(`/api/interparty/${reqId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "FULFILLED",
          responseNote: "Confirmed & delivered in Portfolio Vault.",
        }),
      });
      await onRefresh();
    } finally {
      setFulfillingId(null);
    }
  }

  const interPartyItems = project.interPartyRequests ?? [];

  return (
    <div className="space-y-6">
      {/* 1. OWNER PRIVACY, VISIBILITY & SHARING GOVERNANCE */}
      <section className="arch-card rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-pine" />
              <span className="font-mono text-[11px] uppercase tracking-wider text-pine font-medium">
                Owner Governance · Party Visibility & File Sharing Rules
              </span>
            </div>
            <h2 className="text-lg font-semibold text-ink">
              Control whether parties know each other and how files route
            </h2>
            <p className="text-xs text-ink-secondary max-w-2xl">
              Changes take effect immediately across the Service Provider Portal, Property Manager Hub, and Portfolio Vault.
            </p>
          </div>
          {govFeedback && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-pine-soft text-pine shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {govFeedback}
            </span>
          )}
        </div>

        {/* 3-Way Party Visibility Mode Selector */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {PARTY_VISIBILITY_OPTIONS.map((opt) => {
            const active = project.partyVisibilityMode === opt.value;
            return (
              <button
                key={opt.value}
                id={`visibility-mode-${opt.value.toLowerCase()}`}
                type="button"
                disabled={savingGovernance}
                onClick={() =>
                  updateGovernance(
                    { partyVisibilityMode: opt.value as PartyVisibilityMode },
                    `Party visibility set to ${opt.label}.`
                  )
                }
                className={`text-left p-4 rounded-xl border transition-all ${
                  active
                    ? "bg-pine-soft/70 border-pine ring-1 ring-pine/30"
                    : "bg-canvas border-hairline hover:border-border-strong"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink flex items-center gap-1.5">
                    {opt.value === "CONNECTED" ? (
                      <Network className="w-4 h-4 text-pine" />
                    ) : opt.value === "PM_MEDIATED" ? (
                      <UserCheck className="w-4 h-4 text-brass" />
                    ) : (
                      <EyeOff className="w-4 h-4 text-ink-secondary" />
                    )}
                    {opt.label}
                  </span>
                  {active && (
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-pine text-white">
                      Active
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-ink-secondary leading-relaxed">
                  {opt.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Granular Permission Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {[
            {
              id: "toggle-interparty-contact",
              label: "Direct Inter-Party Contact",
              desc: "Parties can message each other directly",
              value: project.allowInterPartyContact,
              field: "allowInterPartyContact",
            },
            {
              id: "toggle-cross-requests",
              label: "Cross-Provider Item Requests",
              desc: "Providers can request docs from other parties",
              value: project.allowCrossProviderRequests,
              field: "allowCrossProviderRequests",
            },
            {
              id: "toggle-pm-uploads",
              label: "Property Manager Uploads",
              desc: "PM can upload leases & bills for owner",
              value: project.allowPmUploads,
              field: "allowPmUploads",
            },
            {
              id: "toggle-auto-route",
              label: "Auto-Route Deliverables",
              desc: "Zoning, QS, ESA & Appraisals route automatically",
              value: project.autoRouteDeliverables,
              field: "autoRouteDeliverables",
            },
          ].map((toggle) => (
            <button
              key={toggle.id}
              id={toggle.id}
              type="button"
              disabled={savingGovernance}
              onClick={() =>
                updateGovernance(
                  { [toggle.field]: !toggle.value },
                  `${toggle.label} ${!toggle.value ? "enabled" : "disabled"}.`
                )
              }
              className="flex items-start justify-between gap-3 p-3.5 rounded-lg border border-hairline bg-surface hover:border-border-strong text-left transition-colors"
            >
              <div>
                <p className="text-xs font-semibold text-ink">{toggle.label}</p>
                <p className="text-[11px] text-ink-muted mt-0.5">{toggle.desc}</p>
              </div>
              <span
                className={`shrink-0 mt-0.5 text-[10px] font-mono uppercase px-2 py-0.5 rounded font-semibold ${
                  toggle.value
                    ? "bg-pine-soft text-pine"
                    : "bg-subtle text-ink-muted"
                }`}
              >
                {toggle.value ? "ON" : "OFF"}
              </span>
            </button>
          ))}
        </div>

        {/* Default File Access & Property Manager Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-hairline">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-canvas border border-hairline">
            <div>
              <p className="text-xs font-semibold text-ink flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-pine" />
                Default File Sharing Policy
              </p>
              <p className="text-[11px] text-ink-muted">
                Applied to newly uploaded files (override per file in Portfolio Vault)
              </p>
            </div>
            <select
              aria-label="Default File Sharing Policy"
              disabled={savingGovernance}
              value={project.defaultFileAccess}
              onChange={(e) =>
                updateGovernance(
                  { defaultFileAccess: e.target.value },
                  `Default file sharing updated to ${e.target.value.replaceAll("_", " ")}.`
                )
              }
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-hairline bg-surface text-ink"
            >
              <option value="DISCIPLINE_SCOPED">Selected Disciplines Only</option>
              <option value="ALL_PARTIES">All Connected Parties</option>
              <option value="OWNER_ONLY">Owner Only (Manual Approval)</option>
            </select>
          </div>

          <div className="p-3.5 rounded-lg bg-canvas border border-hairline">
            {editingPm ? (
              <form onSubmit={savePmAssignment} className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="PM Firm Name"
                    value={pmName}
                    onChange={(e) => setPmName(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                  />
                  <input
                    type="text"
                    placeholder="PM Contact"
                    value={pmContact}
                    onChange={(e) => setPmContact(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                  />
                  <input
                    type="email"
                    placeholder="PM Email"
                    value={pmEmail}
                    onChange={(e) => setPmEmail(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingPm(false)}
                    className="text-xs text-ink-muted px-2 py-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="text-xs font-semibold px-3 py-1 rounded bg-pine text-white"
                  >
                    Save PM
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-ink flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-brass" />
                    Assigned Property Manager
                  </p>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    {project.propertyManagerName ? (
                      <>
                        <strong>{project.propertyManagerName}</strong> ·{" "}
                        {project.propertyManagerContact}
                      </>
                    ) : (
                      "None assigned yet"
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingPm(true)}
                    className="text-xs font-medium px-2.5 py-1 rounded border border-hairline bg-surface text-ink hover:border-border-strong"
                  >
                    Edit
                  </button>
                  <Link
                    href="/provider"
                    className="text-xs font-semibold text-pine hover:underline inline-flex items-center gap-1"
                  >
                    Provider Portal
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. AUTOMATIC INTER-PARTY DELIVERABLE ROUTING RULES */}
      <section className="arch-card rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-pine font-medium flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Automatic Deliverable Routing Matrix
            </p>
            <h3 className="text-base font-semibold text-ink mt-0.5">
              Reports & approvals automatically reach the right downstream parties
            </h3>
          </div>
          <span
            className={`text-xs font-mono px-2.5 py-1 rounded ${
              project.autoRouteDeliverables
                ? "bg-pine-soft text-pine"
                : "bg-subtle text-ink-muted"
            }`}
          >
            {project.autoRouteDeliverables ? "Auto-Routing Active" : "Auto-Routing Paused"}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {INTERPARTY_ROUTING_RULES.map((rule) => (
            <div
              key={rule.id}
              className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">{rule.sourceLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 text-pine shrink-0" />
              </div>
              <p className="text-xs font-medium text-pine">{rule.triggerLabel}</p>
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[10px] uppercase font-mono text-ink-muted mr-0.5">
                  Sends to:
                </span>
                {rule.targetCategories.map((cat) => (
                  <CategoryTag key={cat} category={cat} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. CONNECTED PARTIES ROSTER & INTER-PARTY REQUEST FEED */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: All Related Parties on This Property */}
        <div className="lg:col-span-5 arch-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-ink flex items-center gap-1.5">
                <Users className="w-4 h-4 text-pine" />
                Related Parties ({relatedParties.length})
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                {project.partyVisibilityMode === "CONNECTED"
                  ? "Visible to each other under Connected Network"
                  : project.partyVisibilityMode === "PM_MEDIATED"
                    ? "Visible to Owner & PM only (PM-Mediated)"
                    : "Visible to Owner only (Blind Roster)"}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {relatedParties.length === 0 ? (
              <p className="text-xs text-ink-muted py-4 text-center">
                Invite or award providers in the Matching tab to populate the roster.
              </p>
            ) : (
              relatedParties.map((party) => (
                <div
                  key={party.isPm ? "PM" : party.providerId}
                  className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{party.firmName}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {party.isPm ? (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-brass-soft text-brass">
                            Property Manager
                          </span>
                        ) : (
                          <CategoryTag category={party.category} />
                        )}
                        <StatusBadge status={party.status} />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-hairline/70 text-[11px] text-ink-secondary">
                    <span className="truncate">
                      {party.contactName}
                      {party.contactEmail ? ` · ${party.contactEmail}` : ""}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openComposerFor(party, "DOCUMENT_REQUEST")}
                        className="px-2 py-1 rounded bg-surface border border-hairline text-ink hover:border-pine font-medium"
                      >
                        Request Item
                      </button>
                      <button
                        type="button"
                        onClick={() => openComposerFor(party, "MESSAGE")}
                        className="p-1 rounded bg-surface border border-hairline text-ink-secondary hover:text-pine"
                        title="Send message"
                      >
                        <Mail className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Live Inter-Party Requests, Messages & Auto-Routed Handoffs */}
        <div className="lg:col-span-7 arch-card rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-ink flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-pine" />
                Inter-Party Exchange & Auto-Routed Handoffs ({interPartyItems.length})
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Cross-provider item requests, messages, and automatic deliverable routing log.
              </p>
            </div>
            <button
              id="new-interparty-request-btn"
              type="button"
              onClick={() => setShowComposer((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-pine text-white hover:bg-pine-hover shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              {showComposer ? "Close" : "New Request / Message"}
            </button>
          </div>

          {showComposer && (
            <form
              onSubmit={handleSendInterParty}
              className="p-4 rounded-xl bg-canvas border border-pine/30 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                    Action Type
                  </label>
                  <select
                    value={requestType}
                    onChange={(e) =>
                      setRequestType(e.target.value as "DOCUMENT_REQUEST" | "MESSAGE")
                    }
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-hairline bg-surface text-ink"
                  >
                    <option value="DOCUMENT_REQUEST">Request Item / Report</option>
                    <option value="MESSAGE">Direct Party Message</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                    From Party
                  </label>
                  <select
                    value={fromKey}
                    onChange={(e) => setFromKey(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-hairline bg-surface text-ink"
                  >
                    <option value="OWNER">Owner · {project.sponsorName}</option>
                    {relatedParties.map((p) => (
                      <option
                        key={p.isPm ? "PM" : p.providerId}
                        value={p.isPm ? "PM" : `PROV:${p.providerId}`}
                      >
                        {p.isPm
                          ? `PM · ${p.firmName}`
                          : `${SERVICE_CATEGORIES[p.category as ServiceCategory]?.shortLabel ?? p.category} · ${p.firmName}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                    To Party
                  </label>
                  <select
                    value={toKey}
                    onChange={(e) => setToKey(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-hairline bg-surface text-ink"
                  >
                    <option value="">Select target party...</option>
                    <option value="OWNER">Owner · {project.sponsorName}</option>
                    {relatedParties.map((p) => (
                      <option
                        key={p.isPm ? "PM" : p.providerId}
                        value={p.isPm ? "PM" : `PROV:${p.providerId}`}
                      >
                        {p.isPm
                          ? `PM · ${p.firmName}`
                          : `${SERVICE_CATEGORIES[p.category as ServiceCategory]?.shortLabel ?? p.category} · ${p.firmName}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {requestType === "DOCUMENT_REQUEST" && (
                <div>
                  <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                    Requested Item Type
                  </label>
                  <select
                    value={requestedDocType}
                    onChange={(e) => setRequestedDocType(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-hairline bg-surface text-ink"
                  >
                    <option value="ZONING_APPROVAL_NOTES">Zoning Approval & Planning Notes</option>
                    <option value="QS_COSTING_REPORT">Quantity Surveyor Costing Report</option>
                    <option value="ENVIRONMENTAL_REPORT">Phase I / II Environmental Report</option>
                    <option value="APPRAISAL_REPORT">AACI Appraisal Report</option>
                    <option value="LEASES_ESTOPPELS">Executed Leases & Estoppels</option>
                    <option value="OPERATING_BILLS">Operating Bills & Property Tax</option>
                    <option value="SITE_PLANS_SURVEY">Architectural Plans / Legal Survey</option>
                  </select>
                </div>
              )}

              <input
                required
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject (e.g., Requesting final PQS draw schedule for Lender review)"
                className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
              />
              <textarea
                required
                rows={2}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Include deadline, reliance wording, or specific items needed..."
                className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowComposer(false)}
                  className="px-3 py-1.5 text-xs text-ink-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingRequest}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sendingRequest ? "Sending..." : "Send"}
                </button>
              </div>
            </form>
          )}

          {/* Feed Items */}
          <div className="space-y-3">
            {interPartyItems.length === 0 ? (
              <p className="text-xs text-ink-muted py-6 text-center">
                No inter-party handoffs or requests yet on this property.
              </p>
            ) : (
              interPartyItems.map((item) => {
                const autoCats = parseJsonArray(item.autoRoutedCategories);
                const isHandoff = item.requestType === "DELIVERABLE_HANDOFF";

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-lg border space-y-2 ${
                      isHandoff
                        ? "bg-pine-soft/30 border-pine/25"
                        : "bg-canvas border-hairline"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-semibold text-ink">{item.fromName}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-pine" />
                        <span className="font-semibold text-pine">{item.toName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded font-medium ${
                            item.status === "FULFILLED"
                              ? "bg-pine-soft text-pine"
                              : item.status === "ROUTED_VIA_OWNER"
                                ? "bg-brass-soft text-brass"
                                : "bg-surface border border-hairline text-ink-secondary"
                          }`}
                        >
                          {item.status.replaceAll("_", " ")}
                        </span>
                        <span className="text-[11px] text-ink-muted">
                          {formatDate(item.createdAt)}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm font-semibold text-ink">{item.subject}</p>
                    <p className="text-xs text-ink-secondary leading-relaxed">{item.details}</p>

                    {item.responseNote && (
                      <p className="text-xs text-pine bg-surface border border-pine/20 rounded px-2.5 py-1.5">
                        <strong>Response:</strong> {item.responseNote}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {autoCats.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-pine-soft text-pine">
                            <Eye className="w-3 h-3" />
                            Auto-routed → {formatCategoryNames(autoCats)}
                          </span>
                        )}
                      </div>
                      {item.status !== "FULFILLED" && (
                        <button
                          type="button"
                          disabled={fulfillingId === item.id}
                          onClick={() => markFulfilled(item.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-pine hover:underline"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {fulfillingId === item.id ? "Updating..." : "Mark Fulfilled"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
