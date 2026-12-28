"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileCheck2,
  Link2,
  MailCheck,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { formatDate } from "@/lib/constants";
import { getDocumentExpiryInfo } from "@/lib/workflow-intelligence";
import type { SerializedProject } from "./types";

interface ClosingConditionsPanelProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
}

const CP_STATUSES = [
  { value: "PENDING", label: "Pending", cls: "bg-subtle text-ink-secondary" },
  { value: "IN_REVIEW", label: "In Review", cls: "bg-brass-soft text-brass" },
  { value: "SATISFIED", label: "Satisfied", cls: "bg-pine-soft text-pine" },
  { value: "WAIVED", label: "Waived", cls: "bg-[#e7f0fb] text-[#1d4f8c]" },
];

export function ClosingConditionsPanel({
  project,
  onRefresh,
}: ClosingConditionsPanelProps) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showAddCp, setShowAddCp] = useState(false);
  const [cpTitle, setCpTitle] = useState("");
  const [cpCategory, setCpCategory] = useState("LENDER");
  const [cpRole, setCpRole] = useState("Real Estate Lawyer");
  const [cpBlocking, setCpBlocking] = useState(true);
  const [cpLinkedDoc, setCpLinkedDoc] = useState("");

  // Reliance letter modal/inline bar
  const [showReliance, setShowReliance] = useState(false);
  const [relCategory, setRelCategory] = useState("APPRAISER");
  const [relFirm, setRelFirm] = useState("");
  const [relLender, setRelLender] = useState("Senior Lender");
  const [relDocId, setRelDocId] = useState("");

  const conditions = project.closingConditions ?? [];
  const uploadedDocs = (project.documents ?? []).filter((d) => d.status !== "REQUESTED");

  const satisfiedCount = conditions.filter(
    (c) => c.status === "SATISFIED" || c.status === "WAIVED"
  ).length;
  const readyPct =
    conditions.length > 0 ? Math.round((satisfiedCount / conditions.length) * 100) : 0;
  const blockingOpen = conditions.filter(
    (c) => c.blocking && c.status !== "SATISFIED" && c.status !== "WAIVED"
  ).length;

  const expiringDocs = useMemo(
    () =>
      uploadedDocs
        .map((doc) => ({ doc, expiry: getDocumentExpiryInfo(doc) }))
        .filter((x) => x.expiry.status === "EXPIRED" || x.expiry.status === "EXPIRING_SOON"),
    [uploadedDocs]
  );

  async function callApi(
    method: "POST" | "PATCH" | "DELETE",
    body?: Record<string, unknown>,
    query = "",
    msg?: string
  ) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/closing-conditions${query}`, {
        method,
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-[11px] uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
            <FileCheck2 className="w-3.5 h-3.5" />
            Closing Conditions Precedent (CP), Reliance Letters &amp; Document Shelf-Life
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-ink">
              Funding Readiness: <span className="font-mono text-pine">{readyPct}%</span>
            </h3>
            <span className="text-xs font-mono text-ink-secondary">
              {satisfiedCount}/{conditions.length} satisfied
            </span>
            {blockingOpen > 0 && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#fdecea] text-[#a63026] font-semibold">
                {blockingOpen} blocking funding
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => setShowReliance((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-pine"
          >
            <MailCheck className="w-3.5 h-3.5 text-brass" />
            Request Reliance Letter
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              callApi(
                "POST",
                { action: "seed_standard" },
                "",
                "Loaded standard Canadian Lender Closing Conditions (CPs)."
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-pine"
          >
            <Sparkles className="w-3.5 h-3.5 text-pine" />
            Load Standard Lender CPs
          </button>
          <button
            type="button"
            onClick={() => setShowAddCp((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
          >
            <Plus className="w-3.5 h-3.5" />
            Add CP
          </button>
        </div>
      </div>

      {/* Funding Readiness Bar */}
      {conditions.length > 0 && (
        <div className="h-2 rounded-full bg-subtle overflow-hidden">
          <div
            className="h-full bg-pine transition-all duration-300"
            style={{ width: `${readyPct}%` }}
          />
        </div>
      )}

      {/* Document Expiry / Shelf-Life Alerts */}
      {expiringDocs.length > 0 && (
        <div className="rounded-lg bg-[#fff8eb] border border-[#e4d3b3] p-3.5 space-y-1.5">
          <p className="text-xs font-semibold text-brass flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Document Expiry &amp; Shelf-Life Alerts ({expiringDocs.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {expiringDocs.map(({ doc, expiry }) => (
              <span
                key={doc.id}
                className={`text-[11px] font-mono px-2 py-1 rounded border ${
                  expiry.status === "EXPIRED"
                    ? "bg-[#fdecea] text-[#a63026] border-[#f2c2be]"
                    : "bg-surface text-brass border-[#e4d3b3]"
                }`}
              >
                {doc.title} · {expiry.label}
              </span>
            ))}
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
      {error && (
        <div className="rounded-lg bg-[#fdecea] px-3.5 py-2 text-xs text-[#a63026] flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Reliance Letter Request Composer */}
      {showReliance && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const linked = uploadedDocs.find((d) => d.id === relDocId);
            const res = await callApi(
              "POST",
              {
                action: "request_reliance_letter",
                targetCategory: relCategory,
                targetFirm: relFirm || `Assigned ${relCategory}`,
                lenderName: relLender,
                linkedDocumentId: relDocId || null,
                reportTitle: linked?.title || "Technical / Valuation Report",
              },
              "",
              `Reliance Letter request sent to ${relFirm || relCategory} addressed to ${relLender}.`
            );
            if (res) {
              setShowReliance(false);
              setRelFirm("");
            }
          }}
          className="rounded-lg bg-canvas border border-pine/30 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
        >
          <div>
            <label className="block text-[11px] text-ink-secondary mb-1">Report Discipline</label>
            <select
              value={relCategory}
              onChange={(e) => setRelCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
            >
              <option value="APPRAISER">Appraiser (AACI Valuation)</option>
              <option value="ENVIRONMENTAL">Environmental (Phase I/II ESA)</option>
              <option value="ENGINEERING_PCA">Building Engineer (PCA)</option>
              <option value="COST_CONSULTANT">Quantity Surveyor (PQS)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-ink-secondary mb-1">Consultant Firm</label>
            <input
              required
              value={relFirm}
              onChange={(e) => setRelFirm(e.target.value)}
              placeholder="e.g. Apex Valuation / EcoGuard ESA"
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
            />
          </div>
          <div>
            <label className="block text-[11px] text-ink-secondary mb-1">
              Addressed To (Lender)
            </label>
            <input
              required
              value={relLender}
              onChange={(e) => setRelLender(e.target.value)}
              placeholder="e.g. Meridian Debt Partners / CMHC"
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
            />
          </div>
          <div>
            <label className="block text-[11px] text-ink-secondary mb-1">
              Existing Vault Report
            </label>
            <select
              value={relDocId}
              onChange={(e) => setRelDocId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
            >
              <option value="">Select report (optional)...</option>
              {uploadedDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowReliance(false)}
              className="px-3 py-1.5 rounded bg-surface border border-hairline text-ink-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 rounded bg-pine text-white font-semibold hover:bg-pine-hover"
            >
              Send Reliance Letter Request
            </button>
          </div>
        </form>
      )}

      {/* Add Custom CP Form */}
      {showAddCp && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await callApi(
              "POST",
              {
                action: "create",
                title: cpTitle,
                category: cpCategory,
                responsibleRole: cpRole,
                blocking: cpBlocking,
                linkedDocumentId: cpLinkedDoc || null,
              },
              "",
              "Closing condition added."
            );
            if (res) {
              setShowAddCp(false);
              setCpTitle("");
              setCpLinkedDoc("");
            }
          }}
          className="rounded-lg bg-canvas border border-hairline p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
        >
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-ink-secondary mb-1">
              Condition Precedent Title *
            </label>
            <input
              required
              value={cpTitle}
              onChange={(e) => setCpTitle(e.target.value)}
              placeholder="e.g. Estoppel Certificates from 80% of Tenants by GLA"
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
            />
          </div>
          <div>
            <label className="block text-[11px] text-ink-secondary mb-1">Responsible Party</label>
            <input
              value={cpRole}
              onChange={(e) => setCpRole(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
            />
          </div>
          <div>
            <label className="block text-[11px] text-ink-secondary mb-1">Link Vault Doc</label>
            <select
              value={cpLinkedDoc}
              onChange={(e) => setCpLinkedDoc(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
            >
              <option value="">None yet</option>
              {uploadedDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={cpBlocking}
                onChange={(e) => setCpBlocking(e.target.checked)}
              />
              Blocking funding (must be satisfied or waived before closing)
            </label>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 rounded bg-pine text-white font-semibold"
            >
              Save Condition
            </button>
          </div>
        </form>
      )}

      {/* CP List */}
      {conditions.length === 0 ? (
        <p className="text-xs text-ink-muted py-4 text-center border border-dashed border-hairline rounded-lg">
          No closing conditions tracked yet. Click &ldquo;Load Standard Lender CPs&rdquo; to seed
          the Canadian commercial funding checklist.
        </p>
      ) : (
        <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface overflow-hidden">
          {conditions.map((cp) => {
            const linkedDoc = uploadedDocs.find((d) => d.id === cp.linkedDocumentId);
            const stMeta = CP_STATUSES.find((s) => s.value === cp.status) ?? CP_STATUSES[0];
            return (
              <div
                key={cp.id}
                className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-subtle text-ink">
                      {cp.code}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-ink">{cp.title}</span>
                    {cp.blocking && cp.status !== "SATISFIED" && cp.status !== "WAIVED" && (
                      <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#fdecea] text-[#a63026] font-semibold">
                        Blocking
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                    <span>Owner: {cp.responsibleRole}</span>
                    {cp.dueDate && <span>Due {formatDate(cp.dueDate)}</span>}
                    {linkedDoc && (
                      <span className="inline-flex items-center gap-1 text-pine font-medium">
                        <Link2 className="w-3 h-3" />
                        {linkedDoc.title}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <select
                    aria-label={`Link doc for ${cp.code}`}
                    value={cp.linkedDocumentId ?? ""}
                    disabled={busy}
                    onChange={(e) =>
                      callApi("PATCH", {
                        conditionId: cp.id,
                        linkedDocumentId: e.target.value || null,
                      })
                    }
                    className="text-[11px] px-2 py-1 rounded border border-hairline bg-canvas text-ink max-w-[160px]"
                  >
                    <option value="">Link Vault doc...</option>
                    {uploadedDocs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`Status for ${cp.code}`}
                    value={cp.status}
                    disabled={busy}
                    onChange={(e) =>
                      callApi("PATCH", { conditionId: cp.id, status: e.target.value })
                    }
                    className={`text-[11px] font-semibold px-2 py-1 rounded border border-hairline ${stMeta.cls}`}
                  >
                    {CP_STATUSES.map((s) => (
                      <option key={s.value} value={s.value} className="bg-surface text-ink">
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => callApi("DELETE", undefined, `?conditionId=${cp.id}`)}
                    className="p-1 rounded text-ink-muted hover:text-[#a63026]"
                    title="Remove condition"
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
