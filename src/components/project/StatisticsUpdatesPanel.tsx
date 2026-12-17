"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  FileSearch,
  Inbox,
  RotateCcw,
  ScanText,
  X,
} from "lucide-react";
import { SERVICE_CATEGORIES, type ServiceCategory } from "@/lib/constants";
import { formatStatValue, type StatChange } from "@/lib/stats-extraction";
import type { SerializedProject } from "./types";

interface Proposal {
  id: string;
  sourceType: string;
  sourceLabel: string;
  sourceParty: string;
  sourceRole: string;
  sourceCategory: string | null;
  sourceDocumentId: string | null;
  changes: string;
  appliedFields: string;
  status: string;
  autoApplied: boolean;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

const SOURCE_TYPE_LABEL: Record<string, string> = {
  TERM_SHEET: "Lender Term Sheet",
  DOCUMENT: "Vault Upload",
  DOCUMENT_VERSION: "Revised Document",
  EXTERNAL_UPLOAD: "External Package Upload",
  VAULT_SCAN: "Scan",
};

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-brass-soft text-brass",
  APPLIED: "bg-pine-soft text-pine",
  PARTIALLY_APPLIED: "bg-pine-soft text-pine",
  DISMISSED: "bg-subtle text-ink-muted",
  REVERTED: "bg-[#fbeae7] text-[#a63a2b]",
};

const PASTE_CATEGORIES: ServiceCategory[] = [
  "LENDER",
  "ARCHITECT",
  "COST_CONSULTANT",
  "APPRAISER",
  "PLANNER",
  "SURVEYOR",
  "PROPERTY_MANAGER",
  "INSURANCE",
  "TAX_ADVISOR",
];

function parseChanges(json: string): StatChange[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function parseList(json: string): string[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

function categoryLabel(c: string | null): string | null {
  if (!c) return null;
  return SERVICE_CATEGORIES[c as ServiceCategory]?.shortLabel ?? c.replaceAll("_", " ");
}

function deltaText(c: StatChange): string | null {
  if (c.kind === "text" || c.currentValue === null || c.currentValue === "") return null;
  const a = Number(c.currentValue);
  const b = Number(c.proposedValue);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a === 0) return null;
  const pct = ((b - a) / Math.abs(a)) * 100;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
}

export function StatisticsUpdatesPanel({
  project,
  onRefresh,
}: {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
}) {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [autoApply, setAutoApply] = useState<boolean>(Boolean(project.statsAutoApply));
  const [showHistory, setShowHistory] = useState(false);
  const [showScan, setShowScan] = useState(false);
  const [scanDocId, setScanDocId] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [pasteParty, setPasteParty] = useState("");
  const [pasteCategory, setPasteCategory] = useState<string>("LENDER");
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/projects/${project.id}/stat-proposals`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { proposals: Proposal[] };
      setProposals(data.proposals);
      setSelected((prev) => {
        const next: Record<string, string[]> = {};
        for (const p of data.proposals) {
          if (p.status === "PENDING") {
            next[p.id] = prev[p.id] ?? parseChanges(p.changes).map((c) => c.field);
          }
        }
        return next;
      });
    }
    setLoading(false);
  }, [project.id]);

  // Reload whenever the project changes (new uploads, awards, saves)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount / project change
    void load();
  }, [load, project]);

  const pending = useMemo(() => proposals.filter((p) => p.status === "PENDING"), [proposals]);
  const history = useMemo(() => proposals.filter((p) => p.status !== "PENDING"), [proposals]);
  const scannableDocs = useMemo(
    () => project.documents.filter((d) => d.status !== "REQUESTED"),
    [project.documents]
  );

  async function act(id: string, action: "apply" | "dismiss" | "revert", fields?: string[]) {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/stat-proposals/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, fields }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setNotice(data.error || "Could not update.");
      await load();
      if (action !== "dismiss") await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function post(body: Record<string, unknown>) {
    setNotice(null);
    setBusyId("scan");
    try {
      const res = await fetch(`/api/projects/${project.id}/stat-proposals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.error || "Could not process.");
        return;
      }
      if (body.action === "scanText" && data.proposal) setPasteText("");
      if (data.message) setNotice(data.message);
      else if (data.proposal) {
        const applied = data.proposal.status === "APPLIED";
        setNotice(
          applied
            ? "Figures read and applied automatically (auto-apply is on)."
            : "Figures read. Review the proposed updates below."
        );
      }
      await load();
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function toggleAutoApply() {
    const next = !autoApply;
    setAutoApply(next);
    const res = await fetch(`/api/projects/${project.id}/stat-proposals`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setAutoApply", value: next }),
    });
    if (!res.ok) setAutoApply(!next);
  }

  function toggleField(pid: string, field: string) {
    setSelected((s) => {
      const cur = s[pid] ?? [];
      return { ...s, [pid]: cur.includes(field) ? cur.filter((f) => f !== field) : [...cur, field] };
    });
  }

  return (
    <section className="arch-card rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
            <Inbox className="w-3.5 h-3.5" />
            Statistics from Related Parties
            {pending.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded bg-brass text-white text-[9px]">
                {pending.length} to review
              </span>
            )}
          </p>
          <h3 className="text-base font-semibold text-ink mt-0.5">
            Updates Read from Term Sheets, Drawings, Reports &amp; Bills
          </h3>
          <p className="text-xs text-ink-secondary">
            When a lender awards or uploads a term sheet, an architect posts drawings or an area
            schedule, or a QS, appraiser, insurer or property manager uploads a report, the figures
            are read and proposed here.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <label className="inline-flex items-center gap-2 text-[11px] text-ink-secondary cursor-pointer select-none">
            <span>Auto-apply party updates</span>
            <button
              type="button"
              role="switch"
              aria-checked={autoApply}
              onClick={toggleAutoApply}
              className={`relative w-8 h-4.5 rounded-full transition-colors ${
                autoApply ? "bg-pine" : "bg-hairline"
              }`}
            >
              <span
                className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow transition-all ${
                  autoApply ? "left-4" : "left-0.5"
                }`}
              />
            </button>
          </label>
          <button
            type="button"
            onClick={() => setShowScan((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border border-hairline text-ink hover:bg-subtle"
          >
            <FileSearch className="w-3.5 h-3.5" />
            Read Figures
          </button>
        </div>
      </div>

      {notice && (
        <div className="text-xs text-ink-secondary bg-canvas border border-hairline rounded-md px-3 py-2 flex items-start justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">
            <X className="w-3.5 h-3.5 text-ink-muted" />
          </button>
        </div>
      )}

      {showScan && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 rounded-lg bg-canvas border border-hairline text-xs">
          <div className="space-y-2">
            <p className="font-semibold text-ink flex items-center gap-1.5">
              <FileSearch className="w-3.5 h-3.5 text-pine" /> Read a Vault document
            </p>
            <p className="text-[11px] text-ink-muted">
              Reads PDF (text-based), CSV, TXT and JSON files plus the document summary.
            </p>
            <select
              value={scanDocId}
              onChange={(e) => setScanDocId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface text-ink"
            >
              <option value="">Select a document…</option>
              {scannableDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                  {d.fileName ? ` — ${d.fileName}` : ""}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!scanDocId || busyId === "scan"}
              onClick={() => post({ action: "scanDocument", documentId: scanDocId })}
              className="px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
            >
              {busyId === "scan" ? "Reading…" : "Read Document"}
            </button>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-ink flex items-center gap-1.5">
              <ScanText className="w-3.5 h-3.5 text-pine" /> Paste figures from an email or letter
            </p>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={pasteParty}
                onChange={(e) => setPasteParty(e.target.value)}
                placeholder="From (firm / person)"
                className="px-2.5 py-1.5 rounded border border-hairline bg-surface text-ink"
              />
              <select
                value={pasteCategory}
                onChange={(e) => setPasteCategory(e.target.value)}
                className="px-2.5 py-1.5 rounded border border-hairline bg-surface text-ink"
              >
                {PASTE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {SERVICE_CATEGORIES[c]?.shortLabel ?? c}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={3}
              placeholder={"e.g. Loan amount: $45,500,000\nInterest rate: 5.85%\nGFA: 98,200 SF · NLA: 84,600 SF"}
              className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface text-ink font-mono text-[11px]"
            />
            <button
              type="button"
              disabled={!pasteText.trim() || busyId === "scan"}
              onClick={() =>
                post({
                  action: "scanText",
                  text: pasteText,
                  sourceParty: pasteParty || undefined,
                  sourceCategory: pasteCategory,
                })
              }
              className="px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
            >
              Read Figures
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-xs text-ink-muted">Loading updates…</p>
      ) : pending.length === 0 ? (
        <div className="p-4 rounded-lg bg-canvas border border-dashed border-hairline text-center text-xs text-ink-secondary">
          No updates waiting for review.
          {autoApply ? " New figures from related parties are applied automatically." : ""}
        </div>
      ) : (
        <div className="space-y-3">
          {pending.map((p) => {
            const changes = parseChanges(p.changes);
            const sel = selected[p.id] ?? [];
            return (
              <div key={p.id} className="rounded-lg border border-[#e4d3b3] bg-brass-soft/30 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">{p.sourceLabel}</p>
                    <p className="text-[11px] text-ink-secondary">
                      {p.sourceParty}
                      {categoryLabel(p.sourceCategory) ? ` · ${categoryLabel(p.sourceCategory)}` : ""}
                      {" · "}
                      {SOURCE_TYPE_LABEL[p.sourceType] ?? p.sourceType}
                      {" · "}
                      {new Date(p.createdAt).toLocaleString("en-CA", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                  {p.sourceDocumentId && (
                    <a
                      href={`?tab=dataroom`}
                      className="text-[11px] font-medium text-pine hover:underline"
                    >
                      View in Vault
                    </a>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-[10px] font-mono uppercase text-ink-muted border-b border-hairline">
                        <th className="w-6" />
                        <th className="text-left py-1.5 font-medium">Field</th>
                        <th className="text-right py-1.5 font-medium">Current</th>
                        <th className="w-6" />
                        <th className="text-left py-1.5 font-medium">Proposed</th>
                        <th className="text-right py-1.5 font-medium">Change</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {changes.map((c) => (
                        <tr key={c.field}>
                          <td className="py-1.5">
                            <input
                              type="checkbox"
                              checked={sel.includes(c.field)}
                              onChange={() => toggleField(p.id, c.field)}
                              aria-label={`Apply ${c.label}`}
                              className="accent-[var(--accent-primary)]"
                            />
                          </td>
                          <td className="py-1.5 text-ink">
                            {c.label}
                            <span className="ml-1.5 text-[10px] text-ink-muted">{c.group}</span>
                          </td>
                          <td className="py-1.5 text-right font-mono text-ink-muted">
                            {formatStatValue(c.currentValue, c.kind)}
                          </td>
                          <td className="text-center">
                            <ArrowRight className="w-3 h-3 text-ink-muted inline" />
                          </td>
                          <td className="py-1.5 font-mono font-semibold text-ink">
                            {formatStatValue(c.proposedValue, c.kind)}
                          </td>
                          <td className="py-1.5 text-right font-mono text-ink-secondary">
                            {deltaText(c) ?? (c.currentValue === null ? "new" : "")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => act(p.id, "dismiss")}
                    className="px-3 py-1.5 rounded-md text-xs text-ink-secondary hover:text-ink hover:bg-subtle"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    disabled={busyId === p.id || sel.length === 0}
                    onClick={() => act(p.id, "apply", sel)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {sel.length === changes.length
                      ? "Apply All"
                      : `Apply ${sel.length} of ${changes.length}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {history.length > 0 && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-secondary hover:text-ink"
          >
            {showHistory ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            Update History ({history.length})
          </button>
          {showHistory && (
            <ul className="mt-2 divide-y divide-hairline text-xs">
              {history.map((p) => {
                const changes = parseChanges(p.changes);
                const applied = parseList(p.appliedFields);
                const shown = applied.length > 0 ? changes.filter((c) => applied.includes(c.field)) : changes;
                const canRevert = p.status === "APPLIED" || p.status === "PARTIALLY_APPLIED";
                return (
                  <li key={p.id} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-ink">
                        <span
                          className={`mr-2 text-[9px] font-mono uppercase px-1.5 py-0.5 rounded font-semibold ${
                            STATUS_STYLE[p.status] ?? "bg-subtle text-ink-muted"
                          }`}
                        >
                          {p.status.replaceAll("_", " ")}
                          {p.autoApplied ? " · auto" : ""}
                        </span>
                        <span className="font-medium">{p.sourceLabel}</span>
                        <span className="text-ink-muted"> — {p.sourceParty}</span>
                      </p>
                      <p className="text-[11px] text-ink-muted font-mono truncate">
                        {shown
                          .map((c) => `${c.label}: ${formatStatValue(c.proposedValue, c.kind)}`)
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[10px] font-mono text-ink-muted">
                        {p.resolvedAt
                          ? new Date(p.resolvedAt).toLocaleDateString("en-CA", { dateStyle: "medium" })
                          : ""}
                      </span>
                      {canRevert && (
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => act(p.id, "revert")}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#a63a2b] hover:underline disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" /> Revert
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
