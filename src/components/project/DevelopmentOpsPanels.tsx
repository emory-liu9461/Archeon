"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  ExternalLink,
  FileWarning,
  KeyRound,
  Lock,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  SERVICE_CATEGORIES,
  formatCurrency,
  formatDate,
  type ServiceCategory,
} from "@/lib/constants";
import {
  DEVELOPMENT_PHASES,
  DEVELOPMENT_PHASE_MAP,
  getDevelopmentPhaseIndex,
  type DevelopmentPhaseKey,
} from "@/lib/development-workflow";
import type { SerializedProject } from "./types";

interface DevelopmentOpsPanelsProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
  actorRole: "PROJECT_OWNER" | "DEVELOPMENT_MANAGER";
  actorName: string;
}

type OpsSubTab = "draws" | "change_orders" | "rfis" | "phase_gates" | "handover";

const HANDOVER_CHECKLIST_DEFAULTS = [
  "As-Built Architectural, Structural & MEP Drawings",
  "Equipment O&M Manuals & Manufacturer Warranties",
  "Municipal Occupancy Permit & Life-Safety Sign-Off",
  "Commissioning Reports & Deficiency Close-Out Log",
  "Pre-Leased Unit Rent Roll & Security Deposits",
];

export function DevelopmentOpsPanels({
  project,
  onRefresh,
  actorRole,
  actorName,
}: DevelopmentOpsPanelsProps) {
  const [subTab, setSubTab] = useState<OpsSubTab>("draws");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Draw form
  const [showDrawForm, setShowDrawForm] = useState(false);
  const [drawTitle, setDrawTitle] = useState("");
  const [drawPeriod, setDrawPeriod] = useState(
    new Date().toLocaleDateString("en-CA", { month: "short", year: "numeric" })
  );
  const [drawGross, setDrawGross] = useState("");
  const [drawHoldbackPct, setDrawHoldbackPct] = useState("10");
  const [drawCostToComplete, setDrawCostToComplete] = useState("");
  const [drawPqs, setDrawPqs] = useState("");
  const [drawGcRef, setDrawGcRef] = useState("");
  const [sendDrawId, setSendDrawId] = useState<string | null>(null);
  const [extLenderFirm, setExtLenderFirm] = useState("");
  const [extLenderEmail, setExtLenderEmail] = useState("");

  // Change order form
  const [showCoForm, setShowCoForm] = useState(false);
  const [coTitle, setCoTitle] = useState("");
  const [coContractor, setCoContractor] = useState("");
  const [coAmount, setCoAmount] = useState("");
  const [coThreshold, setCoThreshold] = useState("25000");
  const [coNotes, setCoNotes] = useState("");

  // RFI form
  const [showRfiForm, setShowRfiForm] = useState(false);
  const [rfiKind, setRfiKind] = useState<"RFI" | "SUBMITTAL">("RFI");
  const [rfiTitle, setRfiTitle] = useState("");
  const [rfiCategory, setRfiCategory] = useState<ServiceCategory>("ARCHITECT");
  const [rfiParty, setRfiParty] = useState("");
  const [rfiSla, setRfiSla] = useState("5");
  const [rfiQuestion, setRfiQuestion] = useState("");
  const [respondingRfiId, setRespondingRfiId] = useState<string | null>(null);
  const [rfiResponseText, setRfiResponseText] = useState("");

  // Phase-gate form
  const currentPhase = (project.developmentPhase || "PRE_DEVELOPMENT") as DevelopmentPhaseKey;
  const currentPhaseIdx = getDevelopmentPhaseIndex(currentPhase);
  const nextPhase =
    currentPhaseIdx < DEVELOPMENT_PHASES.length - 1
      ? DEVELOPMENT_PHASES[currentPhaseIdx + 1]
      : null;
  const [lenderCoSign, setLenderCoSign] = useState("");
  const [gateNotes, setGateNotes] = useState("");

  // Handover wizard
  const [handoverPmFirm, setHandoverPmFirm] = useState(project.propertyManagerName ?? "");
  const [handoverPmContact, setHandoverPmContact] = useState(project.propertyManagerContact ?? "");
  const [handoverPmEmail, setHandoverPmEmail] = useState(project.propertyManagerEmail ?? "");
  const [checkedHandover, setCheckedHandover] = useState<string[]>(HANDOVER_CHECKLIST_DEFAULTS);

  const draws = project.constructionDraws ?? [];
  const changeOrders = project.changeOrders ?? [];
  const rfis = project.rfiSubmittals ?? [];
  const signOffs = project.phaseGateSignOffs ?? [];

  const openRfis = rfis.filter((r) => r.status === "OPEN").length;
  const pendingCos = changeOrders.filter((c) => c.status === "PENDING").length;

  async function callDevOps(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/development-ops`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      setFeedback(successMsg);
      await onRefresh();
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operation failed");
      return null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="arch-card rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-pine font-semibold">
            Development Controls &amp; Construction Execution
          </p>
          <h3 className="text-base font-semibold text-ink mt-0.5">
            Progress Draws, Change Orders, RFIs, Phase-Gate Sign-Offs &amp; PM Handover
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "draws" as const, label: "Lender Draws", count: draws.length },
            { id: "change_orders" as const, label: "Change Orders", count: pendingCos || changeOrders.length },
            { id: "rfis" as const, label: "RFIs & Submittals", count: openRfis || rfis.length },
            { id: "phase_gates" as const, label: "Phase-Gate Sign-Offs", count: signOffs.length },
            { id: "handover" as const, label: "Phase 6 → PM Handover", count: null },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                subTab === t.id
                  ? "bg-pine text-white shadow-xs"
                  : "bg-canvas text-ink-secondary border border-hairline hover:text-ink"
              }`}
            >
              <span>{t.label}</span>
              {t.count !== null && (
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                    subTab === t.id ? "bg-white/20 text-white" : "bg-subtle text-ink-secondary"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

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
      {error && (
        <div className="rounded-lg bg-[#fdecea] px-3.5 py-2 text-xs text-[#a63026] flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={() => setError(null)} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* 1. LENDER PROGRESS DRAW PACKAGE BUILDER */}
      {subTab === "draws" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-secondary">
              Assemble monthly GC claims with 10% Canadian Construction Act / Builders Lien
              statutory holdback, PQS Cost-to-Complete certification, and 1-click External Lender
              delivery.
            </p>
            <button
              type="button"
              onClick={() => setShowDrawForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
            >
              <Plus className="w-3.5 h-3.5" />
              {showDrawForm ? "Close" : "New Draw Package"}
            </button>
          </div>

          {showDrawForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await callDevOps(
                  {
                    action: "create_draw",
                    title: drawTitle || undefined,
                    periodLabel: drawPeriod,
                    grossClaimAmount: Number(drawGross),
                    holdbackPct: Number(drawHoldbackPct || 10),
                    costToComplete: drawCostToComplete ? Number(drawCostToComplete) : null,
                    pqsCertifier: drawPqs,
                    gcInvoiceRef: drawGcRef,
                  },
                  "Progress draw package created with statutory holdback calculated."
                );
                if (res) {
                  setShowDrawForm(false);
                  setDrawTitle("");
                  setDrawGross("");
                  setDrawCostToComplete("");
                }
              }}
              className="rounded-lg bg-canvas border border-hairline p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
            >
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Draw Title</label>
                <input
                  value={drawTitle}
                  onChange={(e) => setDrawTitle(e.target.value)}
                  placeholder="e.g. Excavation & Parkade Shoring"
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Period</label>
                <input
                  value={drawPeriod}
                  onChange={(e) => setDrawPeriod(e.target.value)}
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Gross GC Claim (CAD) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={drawGross}
                  onChange={(e) => setDrawGross(e.target.value)}
                  placeholder="e.g. 1250000"
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Statutory Holdback (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="25"
                  step="0.5"
                  value={drawHoldbackPct}
                  onChange={(e) => setDrawHoldbackPct(e.target.value)}
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  PQS Cost-to-Complete (CAD)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={drawCostToComplete}
                  onChange={(e) => setDrawCostToComplete(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  PQS Certifier / GC Invoice Ref
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    value={drawPqs}
                    onChange={(e) => setDrawPqs(e.target.value)}
                    placeholder="PQS Firm"
                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline text-ink"
                  />
                  <input
                    value={drawGcRef}
                    onChange={(e) => setDrawGcRef(e.target.value)}
                    placeholder="GC Inv #"
                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline text-ink"
                  />
                </div>
              </div>
              <div className="sm:col-span-3 flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-md font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
                >
                  Save Draw Package
                </button>
              </div>
            </form>
          )}

          {draws.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center border border-dashed border-hairline rounded-lg">
              No construction draws created yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {draws.map((d) => (
                <div
                  key={d.id}
                  className="rounded-lg bg-canvas border border-hairline p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-pine-soft text-pine">
                        Draw #{d.drawNumber}
                      </span>
                      <span className="text-sm font-semibold text-ink">{d.title}</span>
                      <span className="text-xs text-ink-muted">({d.periodLabel})</span>
                    </div>
                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-brass-soft text-brass font-semibold">
                      {d.status.replace(/_/g, " ")}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-surface rounded-md p-3 border border-hairline">
                    <div>
                      <p className="text-[10px] font-mono uppercase text-ink-muted">Gross Claim</p>
                      <p className="font-mono font-semibold text-ink">
                        {formatCurrency(d.grossClaimAmount, "CAD", true)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-mono uppercase text-ink-muted">
                        Holdback ({d.holdbackPct}%)
                      </p>
                      <p className="font-mono font-semibold text-brass">
                        −{formatCurrency(d.holdbackAmount, "CAD", true)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-mono uppercase text-ink-muted">Net Advance</p>
                      <p className="font-mono font-bold text-pine">
                        {formatCurrency(d.netAdvanceAmount, "CAD", true)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-mono uppercase text-ink-muted">
                        Cost-to-Complete
                      </p>
                      <p className="font-mono text-ink">
                        {d.costToComplete ? formatCurrency(d.costToComplete, "CAD", true) : "—"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
                      {d.pqsCertifier && <span>PQS: {d.pqsCertifier}</span>}
                      {d.gcInvoiceRef && <span>GC Ref: {d.gcInvoiceRef}</span>}
                      {d.externalShareToken && (
                        <Link
                          href={`/share/${d.externalShareToken}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-pine font-medium hover:underline"
                        >
                          External Lender Link
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {d.status === "DRAFT" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            callDevOps(
                              { action: "update_draw", drawId: d.id, status: "PQS_CERTIFIED" },
                              `Draw #${d.drawNumber} marked PQS Certified.`
                            )
                          }
                          className="px-2.5 py-1 rounded bg-surface border border-hairline text-ink hover:border-pine text-[11px] font-medium"
                        >
                          Mark PQS Certified
                        </button>
                      )}
                      {d.status !== "FUNDED" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setSendDrawId(sendDrawId === d.id ? null : d.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface border border-hairline text-pine hover:border-pine text-[11px] font-medium"
                        >
                          <Send className="w-3 h-3" />
                          Send to External Lender
                        </button>
                      )}
                      {d.status !== "FUNDED" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            callDevOps(
                              { action: "update_draw", drawId: d.id, status: "FUNDED" },
                              `Draw #${d.drawNumber} marked Funded.`
                            )
                          }
                          className="px-2.5 py-1 rounded bg-pine text-white text-[11px] font-semibold hover:bg-pine-hover"
                        >
                          Mark Funded
                        </button>
                      )}
                    </div>
                  </div>

                  {sendDrawId === d.id && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-hairline">
                      <input
                        value={extLenderFirm}
                        onChange={(e) => setExtLenderFirm(e.target.value)}
                        placeholder="Lender Firm (e.g. RBC Commercial)"
                        className="px-2.5 py-1.5 rounded bg-surface border border-hairline text-xs flex-1 min-w-[160px]"
                      />
                      <input
                        type="email"
                        value={extLenderEmail}
                        onChange={(e) => setExtLenderEmail(e.target.value)}
                        placeholder="lender@bank.ca"
                        className="px-2.5 py-1.5 rounded bg-surface border border-hairline text-xs flex-1 min-w-[160px]"
                      />
                      <button
                        type="button"
                        disabled={busy || !extLenderFirm || !extLenderEmail}
                        onClick={async () => {
                          const res = await callDevOps(
                            {
                              action: "update_draw",
                              drawId: d.id,
                              sendExternalLender: true,
                              recipientFirm: extLenderFirm,
                              recipientEmail: extLenderEmail,
                            },
                            `External Lender Draw Package created & sent to ${extLenderFirm}.`
                          );
                          if (res) {
                            setSendDrawId(null);
                            setExtLenderFirm("");
                            setExtLenderEmail("");
                          }
                        }}
                        className="px-3 py-1.5 rounded bg-pine text-white text-xs font-semibold disabled:opacity-50"
                      >
                        Create &amp; Send Package
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. CHANGE ORDERS & CONTINGENCY APPROVAL WORKFLOW */}
      {subTab === "change_orders" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-secondary">
              Track GC change orders against hard-cost contingency. Items above the approval
              threshold require Owner sign-off and automatically update Project Statistics on
              approval.
            </p>
            <button
              type="button"
              onClick={() => setShowCoForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
            >
              <Plus className="w-3.5 h-3.5" />
              {showCoForm ? "Close" : "Log Change Order"}
            </button>
          </div>

          {showCoForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await callDevOps(
                  {
                    action: "create_change_order",
                    title: coTitle,
                    contractorName: coContractor || "General Contractor",
                    amount: Number(coAmount),
                    thresholdLimit: Number(coThreshold || 25000),
                    notes: coNotes,
                  },
                  "Change order logged and routed by approval threshold."
                );
                if (res) {
                  setShowCoForm(false);
                  setCoTitle("");
                  setCoAmount("");
                  setCoNotes("");
                }
              }}
              className="rounded-lg bg-canvas border border-hairline p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
            >
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Change Order Title *
                </label>
                <input
                  required
                  value={coTitle}
                  onChange={(e) => setCoTitle(e.target.value)}
                  placeholder="e.g. Rock Anchor Reinforcement — North Shoring Wall"
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">GC / Trade</label>
                <input
                  value={coContractor}
                  onChange={(e) => setCoContractor(e.target.value)}
                  placeholder="e.g. EllisDon / PCL"
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Amount (CAD) *</label>
                <input
                  type="number"
                  required
                  step="any"
                  value={coAmount}
                  onChange={(e) => setCoAmount(e.target.value)}
                  placeholder="e.g. 42000"
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  DM Approval Limit (CAD)
                </label>
                <input
                  type="number"
                  value={coThreshold}
                  onChange={(e) => setCoThreshold(e.target.value)}
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-ink-secondary mb-1">Notes</label>
                <input
                  value={coNotes}
                  onChange={(e) => setCoNotes(e.target.value)}
                  placeholder="PQS review note or schedule impact..."
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
                />
              </div>
              <div className="flex items-end justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-md font-semibold bg-pine text-white hover:bg-pine-hover"
                >
                  Submit CO
                </button>
              </div>
            </form>
          )}

          {changeOrders.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center border border-dashed border-hairline rounded-lg">
              No change orders logged yet.
            </p>
          ) : (
            <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface overflow-hidden">
              {changeOrders.map((co) => (
                <div
                  key={co.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-subtle text-ink">
                        {co.coNumber}
                      </span>
                      <span className="text-sm font-semibold text-ink">{co.title}</span>
                      <span className="font-mono text-xs font-semibold text-pine">
                        {formatCurrency(co.amount, "CAD", true)}
                      </span>
                      {co.requiresOwnerSignOff && (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-brass-soft text-brass">
                          Owner Sign-Off Required (&gt;{formatCurrency(co.thresholdLimit, "CAD", true)})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-secondary">
                      {co.contractorName}
                      {co.notes ? ` · ${co.notes}` : ""}
                      {co.appliedToBudget ? " · Synced to Hard Costs / Contingency" : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {co.status === "PENDING" ? (
                      <>
                        {(!co.requiresOwnerSignOff || actorRole === "PROJECT_OWNER") && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              callDevOps(
                                {
                                  action: "decide_change_order",
                                  changeOrderId: co.id,
                                  decision:
                                    actorRole === "PROJECT_OWNER"
                                      ? "OWNER_APPROVED"
                                      : "DM_APPROVED",
                                  actorName,
                                  actorRole,
                                  applyToBudget: true,
                                },
                                `${co.coNumber} approved and applied to Hard Costs / Contingency.`
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-pine text-white text-[11px] font-semibold hover:bg-pine-hover"
                          >
                            <DollarSign className="w-3 h-3" />
                            Approve &amp; Update Budget
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            callDevOps(
                              {
                                action: "decide_change_order",
                                changeOrderId: co.id,
                                decision: "REJECTED",
                                actorName,
                                actorRole,
                                applyToBudget: false,
                              },
                              `${co.coNumber} rejected.`
                            )
                          }
                          className="px-2.5 py-1.5 rounded bg-surface border border-hairline text-[#a63026] text-[11px] font-medium"
                        >
                          Reject
                        </button>
                      </>
                    ) : (
                      <span
                        className={`font-mono text-[10px] uppercase px-2 py-1 rounded font-semibold ${
                          co.status === "REJECTED"
                            ? "bg-[#fdecea] text-[#a63026]"
                            : "bg-pine-soft text-pine"
                        }`}
                      >
                        {co.status.replace(/_/g, " ")}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. RFI & SUBMITTAL TRACKING LOOP */}
      {subTab === "rfis" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-secondary">
              Assign RFIs and shop drawing submittals to Architects and Engineers with turnaround
              SLAs and overdue tracking.
            </p>
            <button
              type="button"
              onClick={() => setShowRfiForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
            >
              <Plus className="w-3.5 h-3.5" />
              {showRfiForm ? "Close" : "New RFI / Submittal"}
            </button>
          </div>

          {showRfiForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await callDevOps(
                  {
                    action: "create_rfi",
                    kind: rfiKind,
                    title: rfiTitle,
                    assignedCategory: rfiCategory,
                    assignedPartyName: rfiParty,
                    slaBusinessDays: Number(rfiSla || 5),
                    question: rfiQuestion,
                  },
                  `${rfiKind} logged with ${rfiSla}-business-day turnaround SLA.`
                );
                if (res) {
                  setShowRfiForm(false);
                  setRfiTitle("");
                  setRfiQuestion("");
                }
              }}
              className="rounded-lg bg-canvas border border-hairline p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
            >
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Type</label>
                <select
                  value={rfiKind}
                  onChange={(e) => setRfiKind(e.target.value as "RFI" | "SUBMITTAL")}
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
                >
                  <option value="RFI">RFI (Request for Information)</option>
                  <option value="SUBMITTAL">Shop Drawing Submittal</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Discipline</label>
                <select
                  value={rfiCategory}
                  onChange={(e) => setRfiCategory(e.target.value as ServiceCategory)}
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
                >
                  {(["ARCHITECT", "STRUCTURAL_ENGINEER", "MEP_ENGINEER", "CIVIL_ENGINEER", "GEOTECHNICAL", "PLANNER"] as ServiceCategory[]).map(
                    (c) => (
                      <option key={c} value={c}>
                        {SERVICE_CATEGORIES[c].label}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  SLA (Business Days)
                </label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={rfiSla}
                  onChange={(e) => setRfiSla(e.target.value)}
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-ink-secondary mb-1">Title *</label>
                <input
                  required
                  value={rfiTitle}
                  onChange={(e) => setRfiTitle(e.target.value)}
                  placeholder="e.g. Mass-Timber Glulam Connection Detail at Level 4 Transfer Slab"
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Assigned Firm</label>
                <input
                  value={rfiParty}
                  onChange={(e) => setRfiParty(e.target.value)}
                  placeholder="e.g. Harbourline Architects"
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Question / Submittal Scope *
                </label>
                <textarea
                  required
                  rows={2}
                  value={rfiQuestion}
                  onChange={(e) => setRfiQuestion(e.target.value)}
                  className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
                />
              </div>
              <div className="sm:col-span-3 flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-md font-semibold bg-pine text-white hover:bg-pine-hover"
                >
                  Issue {rfiKind}
                </button>
              </div>
            </form>
          )}

          {rfis.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center border border-dashed border-hairline rounded-lg">
              No RFIs or submittals logged yet.
            </p>
          ) : (
            <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface overflow-hidden">
              {rfis.map((rfi) => {
                const overdue =
                  rfi.status === "OPEN" && new Date(rfi.dueDate).getTime() < Date.now();
                return (
                  <div key={rfi.id} className="p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-subtle text-ink">
                          {rfi.rfiNumber}
                        </span>
                        <span className="text-sm font-semibold text-ink">{rfi.title}</span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-pine-soft text-pine">
                          {SERVICE_CATEGORIES[rfi.assignedCategory as ServiceCategory]?.shortLabel ??
                            rfi.assignedCategory}
                        </span>
                        {overdue && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#fdecea] text-[#a63026] font-semibold">
                            <FileWarning className="w-3 h-3" />
                            OVERDUE
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="font-mono text-ink-muted">
                          SLA {rfi.slaBusinessDays}bd · Due {formatDate(rfi.dueDate)}
                        </span>
                        <span
                          className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded font-semibold ${
                            rfi.status === "CLOSED"
                              ? "bg-pine-soft text-pine"
                              : rfi.status === "RESPONDED"
                                ? "bg-[#e7f0fb] text-[#1d4f8c]"
                                : "bg-brass-soft text-brass"
                          }`}
                        >
                          {rfi.status}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-ink-secondary">{rfi.question}</p>
                    {rfi.responseText && (
                      <p className="text-xs text-pine bg-pine-soft/50 rounded px-2.5 py-1.5">
                        <strong>Response ({rfi.respondedBy || "Consultant"}):</strong>{" "}
                        {rfi.responseText}
                      </p>
                    )}
                    {rfi.status !== "CLOSED" && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setRespondingRfiId(respondingRfiId === rfi.id ? null : rfi.id)
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-pine hover:underline"
                        >
                          <MessageSquare className="w-3 h-3" />
                          Log Consultant Response
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            callDevOps(
                              {
                                action: "respond_rfi",
                                rfiId: rfi.id,
                                status: "CLOSED",
                                respondedBy: actorName,
                              },
                              `${rfi.rfiNumber} closed.`
                            )
                          }
                          className="text-[11px] font-medium text-ink-secondary hover:text-ink"
                        >
                          Mark Closed
                        </button>
                      </div>
                    )}
                    {respondingRfiId === rfi.id && (
                      <div className="flex gap-2 pt-1">
                        <input
                          value={rfiResponseText}
                          onChange={(e) => setRfiResponseText(e.target.value)}
                          placeholder="Enter consultant clarification / shop drawing stamp note..."
                          className="flex-1 px-2.5 py-1.5 rounded bg-canvas border border-hairline text-xs"
                        />
                        <button
                          type="button"
                          disabled={busy || !rfiResponseText.trim()}
                          onClick={async () => {
                            const res = await callDevOps(
                              {
                                action: "respond_rfi",
                                rfiId: rfi.id,
                                status: "RESPONDED",
                                responseText: rfiResponseText,
                                respondedBy: rfi.assignedPartyName || actorName,
                              },
                              `Logged response for ${rfi.rfiNumber}.`
                            );
                            if (res) {
                              setRespondingRfiId(null);
                              setRfiResponseText("");
                            }
                          }}
                          className="px-3 py-1.5 rounded bg-pine text-white text-xs font-semibold"
                        >
                          Save Response
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. PHASE-GATE APPROVAL SIGN-OFFS */}
      {subTab === "phase_gates" && (
        <div className="space-y-4">
          {nextPhase ? (
            <div className="rounded-lg bg-canvas border border-hairline p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-pine" />
                <p className="text-xs font-semibold text-ink">
                  Sign Off Phase Gate: {DEVELOPMENT_PHASE_MAP[currentPhase]?.label} →{" "}
                  {nextPhase.label}
                </p>
              </div>
              <p className="text-xs text-ink-secondary">
                Recording a Phase-Gate Sign-Off locks a snapshot count of approved phase deliverables
                and Vault documents, logs an immutable audit entry, and advances the active phase.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] text-ink-secondary mb-1">
                    Lender / Co-DM Co-Sign (Optional)
                  </label>
                  <input
                    value={lenderCoSign}
                    onChange={(e) => setLenderCoSign(e.target.value)}
                    placeholder="e.g. Meridian Debt Partners — Marcus Vance"
                    className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-ink-secondary mb-1">
                    Gate Sign-Off Notes
                  </label>
                  <input
                    value={gateNotes}
                    onChange={(e) => setGateNotes(e.target.value)}
                    placeholder="e.g. Municipal NOAC received; cleared to advance to permits."
                    className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const res = await callDevOps(
                      {
                        action: "phase_gate_signoff",
                        fromPhase: currentPhase,
                        toPhase: nextPhase.key,
                        signedByName: actorName,
                        signedByRole: actorRole,
                        lenderCoSign,
                        notes: gateNotes,
                      },
                      `Phase gate signed off — advanced to ${nextPhase.label}.`
                    );
                    if (res) {
                      setLenderCoSign("");
                      setGateNotes("");
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Sign Off &amp; Advance to {nextPhase.shortLabel}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-pine bg-pine-soft rounded-lg px-3.5 py-2.5">
              Project is in the final development phase (Occupancy &amp; Handover). Use the Phase 6
              Handover wizard to transition to Property Management.
            </p>
          )}

          {signOffs.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
                Locked Phase-Gate Audit Trail ({signOffs.length})
              </p>
              <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface">
                {signOffs.map((g) => (
                  <div key={g.id} className="p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="font-semibold text-ink flex items-center gap-1.5">
                        <ClipboardCheck className="w-3.5 h-3.5 text-pine" />
                        {g.fromPhase.replace(/_/g, " ")} <ArrowRight className="w-3 h-3" />{" "}
                        {g.toPhase.replace(/_/g, " ")}
                      </p>
                      <p className="text-[11px] text-ink-secondary">
                        Signed by {g.signedByName} · {g.approvedItemCnt} deliverables ·{" "}
                        {g.snapshotDocCount} Vault docs locked
                        {g.lenderCoSign ? ` · Lender co-sign: ${g.lenderCoSign}` : ""}
                      </p>
                      {g.notes && <p className="text-[11px] text-ink-muted">{g.notes}</p>}
                    </div>
                    <span className="font-mono text-[10px] text-ink-muted">
                      {formatDate(g.signedAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. PHASE 6: DEVELOPMENT -> PROPERTY MANAGEMENT HANDOVER WIZARD */}
      {subTab === "handover" && (
        <div className="rounded-lg bg-canvas border border-hairline p-4 space-y-4">
          <div className="flex items-start gap-2.5">
            <KeyRound className="w-4 h-4 text-pine mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">
                Phase 6: Formal Handover to Property Management
              </p>
              <p className="text-xs text-ink-secondary">
                Converts this completed development into a stabilized operating asset: assigns the
                Property Manager, locks the handover checklist in the audit trail, switches Project
                Statistics to <strong>Existing Property Profile</strong>, and sets Capital Stack to{" "}
                <strong>Actual</strong>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[11px] text-ink-secondary mb-1">
                Receiving Property Management Firm
              </label>
              <input
                value={handoverPmFirm}
                onChange={(e) => setHandoverPmFirm(e.target.value)}
                placeholder="e.g. Harbourstone Property Management Inc."
                className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] text-ink-secondary mb-1">
                Property Manager Contact
              </label>
              <input
                value={handoverPmContact}
                onChange={(e) => setHandoverPmContact(e.target.value)}
                placeholder="e.g. Claire Tremblay, CPM"
                className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] text-ink-secondary mb-1">PM Email</label>
              <input
                type="email"
                value={handoverPmEmail}
                onChange={(e) => setHandoverPmEmail(e.target.value)}
                placeholder="pm@harbourstonepm.ca"
                className="w-full px-3 py-1.5 rounded bg-surface border border-hairline text-ink"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
              Handover Package Checklist
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {HANDOVER_CHECKLIST_DEFAULTS.map((item) => {
                const checked = checkedHandover.includes(item);
                return (
                  <label
                    key={item}
                    className="flex items-center gap-2 text-xs text-ink-secondary bg-surface px-3 py-2 rounded border border-hairline cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setCheckedHandover((prev) =>
                          prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
                        )
                      }
                    />
                    <span>{item}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                callDevOps(
                  {
                    action: "handover_to_pm",
                    propertyManagerName: handoverPmFirm,
                    propertyManagerContact: handoverPmContact,
                    propertyManagerEmail: handoverPmEmail,
                    signedByName: actorName,
                    checklistItems: checkedHandover,
                  },
                  "Completed formal handover to Property Management & switched Statistics to Existing Property Profile."
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Complete Handover to Property Management
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
