"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Hammer,
  Plus,
  Receipt,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/constants";
import {
  computeCamReconciliation,
  computeLeaseAlerts,
} from "@/lib/workflow-intelligence";
import type { SerializedProject } from "./types";

interface PropertyOpsWorkflowPanelProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
}

const CAPEX_STATUSES = [
  { value: "QUOTING", label: "Quoting" },
  { value: "APPROVED", label: "Approved" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "HOLDBACK_RELEASE", label: "Holdback Release" },
  { value: "COMPLETED", label: "Completed" },
];

export function PropertyOpsWorkflowPanel({
  project,
  onRefresh,
}: PropertyOpsWorkflowPanelProps) {
  const [subTab, setSubTab] = useState<"leases" | "cam" | "capex">("leases");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // CapEx / TI form
  const [showCapexForm, setShowCapexForm] = useState(false);
  const [capexKind, setCapexKind] = useState<"CAPEX" | "TENANT_IMPROVEMENT">("CAPEX");
  const [capexTitle, setCapexTitle] = useState("");
  const [capexArea, setCapexArea] = useState("");
  const [capexContractor, setCapexContractor] = useState("");
  const [capexQuoted, setCapexQuoted] = useState("");
  const [capexPermit, setCapexPermit] = useState(false);
  const [capexTarget, setCapexTarget] = useState("");

  const records = project.portfolioRecords ?? [];
  const bills = records.filter((r) => r.recordType === "OPERATING_BILL");
  const capexItems = project.capexProjects ?? [];

  const leaseAlerts = useMemo(() => computeLeaseAlerts(records), [records]);
  const camSummary = useMemo(() => computeCamReconciliation(records), [records]);

  async function callPropertyOps(
    method: "POST" | "DELETE",
    body?: Record<string, unknown>,
    query = "",
    msg?: string
  ) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/property-ops${query}`, {
        method,
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Property operations request failed");
      if (msg) setFeedback(msg);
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
    <section className="arch-card rounded-xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5" />
            Property Management &amp; Operating Asset Workflows
          </p>
          <h3 className="text-base font-semibold text-ink mt-0.5">
            Lease Renewal Pipeline, CAM / Tax Reconciliation &amp; CapEx / TI Tracker
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1">
            {[
              { id: "leases" as const, label: "Lease Alerts", count: leaseAlerts.length },
              { id: "cam" as const, label: "CAM / OpEx", count: bills.length },
              { id: "capex" as const, label: "CapEx & TI", count: capexItems.length },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium ${
                  subTab === t.id
                    ? "bg-pine text-white"
                    : "bg-canvas text-ink-secondary border border-hairline hover:text-ink"
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                    subTab === t.id ? "bg-white/20 text-white" : "bg-subtle text-ink-secondary"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={busy || records.length === 0}
            onClick={() =>
              callPropertyOps(
                "POST",
                { action: "sync_to_statistics" },
                "",
                "Synced leases, CAM recovery & OpEx directly into Project Statistics."
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-surface border border-pine/40 text-pine hover:bg-pine-soft disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync to Project Stats
          </button>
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
        <div className="rounded-lg bg-[#fdecea] px-3.5 py-2 text-xs text-[#a63026] flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* 1. LEASE RENEWAL & OPTION NOTICE PIPELINE */}
      {subTab === "leases" && (
        <div className="space-y-3">
          {leaseAlerts.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center border border-dashed border-hairline rounded-lg">
              No dated commercial leases recorded in the portfolio yet.
            </p>
          ) : (
            <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface overflow-hidden">
              {leaseAlerts.map((la) => (
                <div
                  key={la.recordId}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5 text-pine" />
                      <span className="text-sm font-semibold text-ink">{la.tenant}</span>
                      <span className="text-xs text-ink-secondary">— {la.title}</span>
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                          la.urgency === "CRITICAL_60D"
                            ? "bg-[#fdecea] text-[#a63026]"
                            : la.urgency === "UPCOMING_90D"
                              ? "bg-brass-soft text-brass"
                              : la.urgency === "WATCH_180D"
                                ? "bg-[#e7f0fb] text-[#1d4f8c]"
                                : "bg-pine-soft text-pine"
                        }`}
                      >
                        {la.daysToExpiry < 0
                          ? `Expired ${Math.abs(la.daysToExpiry)}d ago`
                          : `Expires in ${la.daysToExpiry}d`}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-muted font-mono">
                      End: {formatDate(la.endDate)} · Annual Rent:{" "}
                      {formatCurrency(la.annualRent, "CAD", true)} · Option Notice:{" "}
                      {la.optionNoticeDays}d prior (
                      {la.daysToOptionDeadline <= 0
                        ? "Notice window open"
                        : `${la.daysToOptionDeadline}d to notice`}
                      )
                      {la.escalationPct ? ` · ${la.escalationPct}%/yr escalation` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callPropertyOps(
                        "POST",
                        { action: "update_record_meta", recordId: la.recordId, status: "RENEWING" },
                        "",
                        `Marked ${la.tenant} lease as Renewing.`
                      )
                    }
                    className="px-2.5 py-1 rounded bg-canvas border border-hairline text-[11px] font-medium text-ink hover:border-pine shrink-0"
                  >
                    Flag Renewal In Progress
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. OPERATING BILL & CAM / TAX RECONCILIATION */}
      {subTab === "cam" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg bg-canvas border border-hairline p-3">
              <p className="text-[10px] font-mono uppercase text-ink-muted">Total Annual Bills</p>
              <p className="mt-1 font-mono text-base font-bold text-ink">
                {formatCurrency(camSummary.totalAnnualBills, "CAD", true)}
              </p>
            </div>
            <div className="rounded-lg bg-canvas border border-hairline p-3">
              <p className="text-[10px] font-mono uppercase text-ink-muted">
                Recoverable (CAM / Tax)
              </p>
              <p className="mt-1 font-mono text-base font-bold text-pine">
                {formatCurrency(camSummary.recoverableAnnual, "CAD", true)}
              </p>
            </div>
            <div className="rounded-lg bg-canvas border border-hairline p-3">
              <p className="text-[10px] font-mono uppercase text-ink-muted">
                Non-Recoverable (Owner)
              </p>
              <p className="mt-1 font-mono text-base font-bold text-brass">
                {formatCurrency(camSummary.nonRecoverableAnnual, "CAD", true)}
              </p>
            </div>
            <div className="rounded-lg bg-canvas border border-hairline p-3">
              <p className="text-[10px] font-mono uppercase text-ink-muted">CAM Recovery Rate</p>
              <p className="mt-1 font-mono text-base font-bold text-ink">
                {camSummary.recoveryPct.toFixed(1)}%
              </p>
            </div>
          </div>

          {bills.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center border border-dashed border-hairline rounded-lg">
              No operating bills (property tax, utilities, insurance) uploaded yet.
            </p>
          ) : (
            <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface overflow-hidden">
              {bills.map((b) => {
                const annual = b.amountAnnual ?? (b.amountMonthly ? b.amountMonthly * 12 : 0);
                const recType = b.recoveryType || "RECOVERABLE";
                return (
                  <div
                    key={b.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Receipt className="w-3.5 h-3.5 text-brass shrink-0" />
                      <span className="font-semibold text-ink truncate">{b.title}</span>
                      <span className="text-ink-muted">({b.counterparty})</span>
                      <span className="font-mono font-semibold text-ink">
                        {formatCurrency(annual, "CAD", true)}/yr
                      </span>
                    </div>
                    <select
                      aria-label={`CAM recovery type for ${b.title}`}
                      value={recType}
                      disabled={busy}
                      onChange={(e) =>
                        callPropertyOps(
                          "POST",
                          {
                            action: "update_record_meta",
                            recordId: b.id,
                            recoveryType: e.target.value,
                          },
                          "",
                          `Updated CAM classification for ${b.title}.`
                        )
                      }
                      className="text-[11px] px-2 py-1 rounded border border-hairline bg-canvas text-ink font-medium"
                    >
                      <option value="RECOVERABLE">Recoverable (CAM / Tax)</option>
                      <option value="NNN_PASS_THROUGH">NNN Direct Pass-Through</option>
                      <option value="NON_RECOVERABLE">Non-Recoverable (Owner OpEx)</option>
                    </select>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 3. CAPEX & TENANT IMPROVEMENT (TI) MINI-WORKFLOW */}
      {subTab === "capex" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-ink-secondary">
              Lightweight CapEx &amp; Tenant Improvement execution tracker for existing buildings
              (quotes, permits, and 10% Construction Act lien holdback release).
            </p>
            <button
              type="button"
              onClick={() => setShowCapexForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {showCapexForm ? "Close" : "Add CapEx / TI"}
            </button>
          </div>

          {showCapexForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await callPropertyOps(
                  "POST",
                  {
                    action: "create_capex",
                    kind: capexKind,
                    title: capexTitle,
                    tenantOrArea: capexArea,
                    contractorName: capexContractor,
                    quotedAmount: capexQuoted ? Number(capexQuoted) : null,
                    permitRequired: capexPermit,
                    targetDate: capexTarget || null,
                  },
                  "",
                  "CapEx / TI work item added with 10% holdback calculated."
                );
                if (res) {
                  setShowCapexForm(false);
                  setCapexTitle("");
                  setCapexArea("");
                  setCapexQuoted("");
                }
              }}
              className="rounded-lg bg-canvas border border-hairline p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
            >
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Type</label>
                <select
                  value={capexKind}
                  onChange={(e) => setCapexKind(e.target.value as "CAPEX" | "TENANT_IMPROVEMENT")}
                  className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                >
                  <option value="CAPEX">Building CapEx (Roof / HVAC / Envelope)</option>
                  <option value="TENANT_IMPROVEMENT">Tenant Improvement (TI Fit-Out)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-ink-secondary mb-1">Project Title *</label>
                <input
                  required
                  value={capexTitle}
                  onChange={(e) => setCapexTitle(e.target.value)}
                  placeholder="e.g. RTU-3 HVAC Heat-Pump Retrofit / Suite 400 Law Office Fit-Out"
                  className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Suite / Building Area</label>
                <input
                  value={capexArea}
                  onChange={(e) => setCapexArea(e.target.value)}
                  placeholder="e.g. Suite 400 / Roof"
                  className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">GC / Trade Contractor</label>
                <input
                  value={capexContractor}
                  onChange={(e) => setCapexContractor(e.target.value)}
                  placeholder="e.g. Apex Mechanical"
                  className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Quoted Amount (CAD)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={capexQuoted}
                  onChange={(e) => setCapexQuoted(e.target.value)}
                  placeholder="e.g. 145000"
                  className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Target Completion</label>
                <input
                  type="date"
                  value={capexTarget}
                  onChange={(e) => setCapexTarget(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                />
              </div>
              <div className="sm:col-span-2 flex items-end justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={capexPermit}
                    onChange={(e) => setCapexPermit(e.target.checked)}
                  />
                  Municipal Building Permit Required
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded bg-pine text-white font-semibold"
                >
                  Save CapEx / TI
                </button>
              </div>
            </form>
          )}

          {capexItems.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center border border-dashed border-hairline rounded-lg">
              No CapEx or Tenant Improvement projects logged yet.
            </p>
          ) : (
            <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface overflow-hidden">
              {capexItems.map((cx) => (
                <div
                  key={cx.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Hammer className="w-3.5 h-3.5 text-brass" />
                      <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-subtle text-ink-secondary">
                        {cx.kind === "TENANT_IMPROVEMENT" ? "TI" : "CapEx"}
                      </span>
                      <span className="text-sm font-semibold text-ink">{cx.title}</span>
                      {cx.tenantOrArea && (
                        <span className="text-xs text-ink-muted">· {cx.tenantOrArea}</span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-ink-secondary">
                      {cx.contractorName ? `${cx.contractorName} · ` : ""}
                      {cx.quotedAmount ? `Quote: ${formatCurrency(cx.quotedAmount, "CAD", true)}` : ""}
                      {cx.holdbackAmount
                        ? ` · 10% Holdback: ${formatCurrency(cx.holdbackAmount, "CAD", true)}`
                        : ""}
                      {cx.permitRequired ? ` · Permit: ${cx.permitStatus || "APPLIED"}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      aria-label={`Status for ${cx.title}`}
                      value={cx.status}
                      disabled={busy}
                      onChange={(e) =>
                        callPropertyOps("POST", {
                          action: "update_capex",
                          capexId: cx.id,
                          status: e.target.value,
                        })
                      }
                      className="text-[11px] px-2 py-1 rounded border border-hairline bg-canvas text-ink font-medium"
                    >
                      {CAPEX_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => callPropertyOps("DELETE", undefined, `?capexId=${cx.id}`)}
                      className="p-1 rounded text-ink-muted hover:text-[#a63026]"
                      title="Delete CapEx item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
