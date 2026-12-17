"use client";

import { useMemo, useState } from "react";
import {
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  Hammer,
  Layers,
  Save,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import { formatCurrency } from "@/lib/constants";
import { computeProjectStatistics } from "@/lib/project-statistics";
import { parseProjectDocumentText } from "@/lib/document-parser";
import type { SerializedProject } from "./types";

interface ProjectStatisticsTabProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
}

function toNumStr(v: number | null | undefined): string {
  return typeof v === "number" && Number.isFinite(v) ? String(v) : "";
}

function parseOptionalNumber(s: string): number | null {
  const cleaned = s.replace(/,/g, "").trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function ProjectStatisticsTab({ project, onRefresh }: ProjectStatisticsTabProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  // Separate Verified Statistics Sync state (kept cleanly separate from Vault file uploads)
  const [syncGfa, setSyncGfa] = useState<string>(toNumStr(project.squareFeet));
  const [syncUnits, setSyncUnits] = useState<string>(toNumStr(project.units));
  const [syncNoi, setSyncNoi] = useState<string>(toNumStr(project.inPlaceNoi));
  const [syncOccupancy, setSyncOccupancy] = useState<string>(toNumStr(project.occupancyPct));
  const [syncWalt, setSyncWalt] = useState<string>(toNumStr(project.waltYears));
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncingStats, setSyncingStats] = useState(false);

  async function handleScanStatsFile(file: File | null) {
    setSyncNotice(null);
    if (!file) return;
    if (/\.(csv|tsv|txt|json)$/i.test(file.name)) {
      const text = await file.text();
      const extracted = parseProjectDocumentText(file.name, text);
      if (extracted.squareFeet) setSyncGfa(String(extracted.squareFeet));
      if (extracted.units) setSyncUnits(String(extracted.units));
      if (extracted.inPlaceNoi) setSyncNoi(String(extracted.inPlaceNoi));
      if (extracted.occupancyPct !== undefined) setSyncOccupancy(String(extracted.occupancyPct));
      if (extracted.waltYears !== undefined) setSyncWalt(String(extracted.waltYears));
      setSyncNotice(
        `Extracted figures from ${file.name}. Review the 5 fields below and click "Sync Verified Statistics" to update the Project Profile.`
      );
    } else {
      setSyncNotice("Please select a CSV, TSV, TXT, or JSON rent roll / spec file to auto-extract.");
    }
  }

  async function handleSyncVerifiedStats(e: React.FormEvent) {
    e.preventDefault();
    setSyncingStats(true);
    setSyncNotice(null);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          squareFeet: parseOptionalNumber(syncGfa) ?? project.squareFeet,
          units: parseOptionalNumber(syncUnits),
          inPlaceNoi: parseOptionalNumber(syncNoi),
          occupancyPct: parseOptionalNumber(syncOccupancy),
          waltYears: parseOptionalNumber(syncWalt),
          statsVerifiedFromDocs: true,
        }),
      });
      if (res.ok) {
        setSyncNotice("Verified statistics synced directly to Project Profile.");
        await onRefresh();
      }
    } finally {
      setSyncingStats(false);
    }
  }

  // Editable form state
  const [capitalStackMode, setCapitalStackMode] = useState<"PROJECTED" | "ACTUAL">(
    project.capitalStackMode === "ACTUAL" || project.status === "CLOSED" ? "ACTUAL" : "PROJECTED"
  );
  const [purchasePrice, setPurchasePrice] = useState(toNumStr(project.purchasePrice));
  const [seniorDebtAmount, setSeniorDebtAmount] = useState(
    toNumStr(project.seniorDebtAmount ?? project.loanAmount)
  );
  const [seniorDebtRate, setSeniorDebtRate] = useState(toNumStr(project.seniorDebtRate));
  const [mezzanineDebtAmount, setMezzanineDebtAmount] = useState(
    toNumStr(project.mezzanineDebtAmount)
  );
  const [preferredEquityAmount, setPreferredEquityAmount] = useState(
    toNumStr(project.preferredEquityAmount)
  );
  const [sponsorEquityAmount, setSponsorEquityAmount] = useState(
    toNumStr(project.sponsorEquityAmount)
  );

  const [projectedGrossIncome, setProjectedGrossIncome] = useState(
    toNumStr(project.projectedGrossIncome)
  );
  const [vacancyRatePct, setVacancyRatePct] = useState(toNumStr(project.vacancyRatePct));
  const [projectedOperatingExpenses, setProjectedOperatingExpenses] = useState(
    toNumStr(project.projectedOperatingExpenses)
  );
  const [projectedNoi, setProjectedNoi] = useState(toNumStr(project.projectedNoi));
  const [inPlaceNoi, setInPlaceNoi] = useState(toNumStr(project.inPlaceNoi));
  const [exitCapRatePct, setExitCapRatePct] = useState(toNumStr(project.exitCapRatePct));
  const [occupancyPct, setOccupancyPct] = useState(toNumStr(project.occupancyPct));
  const [waltYears, setWaltYears] = useState(toNumStr(project.waltYears));

  const [landAcquisitionCost, setLandAcquisitionCost] = useState(
    toNumStr(project.landAcquisitionCost)
  );
  const [hardCosts, setHardCosts] = useState(toNumStr(project.hardCosts));
  const [softCosts, setSoftCosts] = useState(toNumStr(project.softCosts));
  const [financingCarryCosts, setFinancingCarryCosts] = useState(
    toNumStr(project.financingCarryCosts)
  );
  const [contingencyAmount, setContingencyAmount] = useState(toNumStr(project.contingencyAmount));

  const [squareFeet, setSquareFeet] = useState(toNumStr(project.squareFeet));
  const [lotAreaSqFt, setLotAreaSqFt] = useState(toNumStr(project.lotAreaSqFt));
  const [storeys, setStoreys] = useState(toNumStr(project.storeys));
  const [units, setUnits] = useState(toNumStr(project.units));
  const [zoningCode, setZoningCode] = useState(project.zoningCode ?? "");

  function startEditing() {
    setCapitalStackMode(
      project.capitalStackMode === "ACTUAL" || project.status === "CLOSED"
        ? "ACTUAL"
        : "PROJECTED"
    );
    setPurchasePrice(toNumStr(project.purchasePrice));
    setSeniorDebtAmount(toNumStr(project.seniorDebtAmount ?? project.loanAmount));
    setSeniorDebtRate(toNumStr(project.seniorDebtRate));
    setMezzanineDebtAmount(toNumStr(project.mezzanineDebtAmount));
    setPreferredEquityAmount(toNumStr(project.preferredEquityAmount));
    setSponsorEquityAmount(toNumStr(project.sponsorEquityAmount));
    setProjectedGrossIncome(toNumStr(project.projectedGrossIncome));
    setVacancyRatePct(toNumStr(project.vacancyRatePct));
    setProjectedOperatingExpenses(toNumStr(project.projectedOperatingExpenses));
    setProjectedNoi(toNumStr(project.projectedNoi));
    setInPlaceNoi(toNumStr(project.inPlaceNoi));
    setExitCapRatePct(toNumStr(project.exitCapRatePct));
    setOccupancyPct(toNumStr(project.occupancyPct));
    setWaltYears(toNumStr(project.waltYears));
    setLandAcquisitionCost(toNumStr(project.landAcquisitionCost));
    setHardCosts(toNumStr(project.hardCosts));
    setSoftCosts(toNumStr(project.softCosts));
    setFinancingCarryCosts(toNumStr(project.financingCarryCosts));
    setContingencyAmount(toNumStr(project.contingencyAmount));
    setSquareFeet(toNumStr(project.squareFeet));
    setLotAreaSqFt(toNumStr(project.lotAreaSqFt));
    setStoreys(toNumStr(project.storeys));
    setUnits(toNumStr(project.units));
    setZoningCode(project.zoningCode ?? "");
    setSavedBanner(false);
    setEditing(true);
  }

  // Live stats preview (uses draft values while editing, saved project otherwise)
  const stats = useMemo(() => {
    if (!editing) {
      return computeProjectStatistics(project);
    }
    return computeProjectStatistics({
      status: project.status,
      dealType: project.dealType,
      purchasePrice: parseOptionalNumber(purchasePrice) ?? project.purchasePrice,
      loanAmount: parseOptionalNumber(seniorDebtAmount) ?? project.loanAmount,
      squareFeet: parseOptionalNumber(squareFeet) ?? project.squareFeet,
      lotAreaSqFt: parseOptionalNumber(lotAreaSqFt),
      storeys: parseOptionalNumber(storeys),
      units: parseOptionalNumber(units),
      inPlaceNoi: parseOptionalNumber(inPlaceNoi),
      occupancyPct: parseOptionalNumber(occupancyPct),
      waltYears: parseOptionalNumber(waltYears),
      capitalStackMode,
      seniorDebtAmount: parseOptionalNumber(seniorDebtAmount),
      seniorDebtRate: parseOptionalNumber(seniorDebtRate),
      mezzanineDebtAmount: parseOptionalNumber(mezzanineDebtAmount),
      preferredEquityAmount: parseOptionalNumber(preferredEquityAmount),
      sponsorEquityAmount: parseOptionalNumber(sponsorEquityAmount),
      projectedGrossIncome: parseOptionalNumber(projectedGrossIncome),
      vacancyRatePct: parseOptionalNumber(vacancyRatePct),
      projectedOperatingExpenses: parseOptionalNumber(projectedOperatingExpenses),
      projectedNoi: parseOptionalNumber(projectedNoi),
      exitCapRatePct: parseOptionalNumber(exitCapRatePct),
      landAcquisitionCost: parseOptionalNumber(landAcquisitionCost),
      hardCosts: parseOptionalNumber(hardCosts),
      softCosts: parseOptionalNumber(softCosts),
      financingCarryCosts: parseOptionalNumber(financingCarryCosts),
      contingencyAmount: parseOptionalNumber(contingencyAmount),
    });
  }, [
    editing,
    project,
    purchasePrice,
    seniorDebtAmount,
    seniorDebtRate,
    mezzanineDebtAmount,
    preferredEquityAmount,
    sponsorEquityAmount,
    projectedGrossIncome,
    vacancyRatePct,
    projectedOperatingExpenses,
    projectedNoi,
    inPlaceNoi,
    exitCapRatePct,
    occupancyPct,
    waltYears,
    landAcquisitionCost,
    hardCosts,
    softCosts,
    financingCarryCosts,
    contingencyAmount,
    squareFeet,
    lotAreaSqFt,
    storeys,
    units,
    capitalStackMode,
  ]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          capitalStackMode,
          purchasePrice: parseOptionalNumber(purchasePrice) ?? project.purchasePrice,
          seniorDebtAmount: parseOptionalNumber(seniorDebtAmount),
          seniorDebtRate: parseOptionalNumber(seniorDebtRate),
          mezzanineDebtAmount: parseOptionalNumber(mezzanineDebtAmount),
          preferredEquityAmount: parseOptionalNumber(preferredEquityAmount),
          sponsorEquityAmount: parseOptionalNumber(sponsorEquityAmount),
          projectedGrossIncome: parseOptionalNumber(projectedGrossIncome),
          vacancyRatePct: parseOptionalNumber(vacancyRatePct),
          projectedOperatingExpenses: parseOptionalNumber(projectedOperatingExpenses),
          projectedNoi: parseOptionalNumber(projectedNoi),
          inPlaceNoi: parseOptionalNumber(inPlaceNoi),
          exitCapRatePct: parseOptionalNumber(exitCapRatePct),
          occupancyPct: parseOptionalNumber(occupancyPct),
          waltYears: parseOptionalNumber(waltYears),
          landAcquisitionCost: parseOptionalNumber(landAcquisitionCost),
          hardCosts: parseOptionalNumber(hardCosts),
          softCosts: parseOptionalNumber(softCosts),
          financingCarryCosts: parseOptionalNumber(financingCarryCosts),
          contingencyAmount: parseOptionalNumber(contingencyAmount),
          squareFeet: parseOptionalNumber(squareFeet) ?? project.squareFeet,
          lotAreaSqFt: parseOptionalNumber(lotAreaSqFt),
          storeys: parseOptionalNumber(storeys),
          units: parseOptionalNumber(units),
          zoningCode,
        }),
      });
      if (res.ok) {
        setEditing(false);
        setSavedBanner(true);
        await onRefresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <section className="arch-card rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5" />
            General Project Statistics &amp; Underwriting (CAD)
          </p>
          <h2 className="text-lg font-semibold text-ink mt-0.5">
            Capital Stack, Projected Income, Operating Expenses &amp; Construction Budget
          </h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Track projected or closed financing sources, stabilized operating pro-forma, and
            hard/soft cost budgets for lenders, appraisers, and equity partners.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (editing ? setEditing(false) : startEditing())}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold shrink-0 self-start sm:self-auto ${
            editing
              ? "bg-subtle text-ink hover:bg-muted"
              : "bg-pine text-white hover:bg-pine-hover shadow-xs"
          }`}
        >
          {editing ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
          {editing ? "Close Editor" : "Edit Project Statistics"}
        </button>
      </section>

      {savedBanner && (
        <div className="p-3 rounded-lg bg-pine-soft border border-[#c3dad2] text-xs font-medium text-pine flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Project underwriting statistics updated and synced across your deal room.</span>
        </div>
      )}

      {/* Inline Statistics Editor */}
      {editing && (
        <form onSubmit={handleSave} className="arch-card rounded-xl p-5 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-hairline">
            <p className="text-sm font-semibold text-ink">
              Update General Project Statistics &amp; Underwriting
            </p>
            <div className="inline-flex rounded-md border border-hairline bg-canvas p-0.5">
              <button
                type="button"
                onClick={() => setCapitalStackMode("PROJECTED")}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                  capitalStackMode === "PROJECTED"
                    ? "bg-brass-soft text-brass"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Projected (Not Closed Yet)
              </button>
              <button
                type="button"
                onClick={() => setCapitalStackMode("ACTUAL")}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                  capitalStackMode === "ACTUAL"
                    ? "bg-pine text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Closed / Actual
              </button>
            </div>
          </div>

          {/* Section 1: Capital Stack */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-semibold">
              1. {capitalStackMode === "PROJECTED" ? "Projected" : "Closed"} Capital Stack (CAD)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Purchase Price / Total Project Basis
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Senior Debt Amount (CAD)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={seniorDebtAmount}
                  onChange={(e) => setSeniorDebtAmount(e.target.value)}
                  placeholder="e.g., 34000000"
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Senior Debt Interest Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={25}
                  step="0.05"
                  value={seniorDebtRate}
                  onChange={(e) => setSeniorDebtRate(e.target.value)}
                  placeholder="e.g., 5.10"
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Mezzanine / 2nd Mortgage / VTB (CAD)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={mezzanineDebtAmount}
                  onChange={(e) => setMezzanineDebtAmount(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  JV / Preferred LP Equity (CAD)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={preferredEquityAmount}
                  onChange={(e) => setPreferredEquityAmount(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Sponsor / Owner Equity (blank = auto-balance)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={sponsorEquityAmount}
                  onChange={(e) => setSponsorEquityAmount(e.target.value)}
                  placeholder="Auto-calculated balance"
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Projected Income & Operating Expenses */}
          <div className="space-y-2.5 pt-3 border-t border-hairline">
            <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-semibold">
              2. Projected Annual Income &amp; Operating Expenses (CAD)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Projected Gross Income (PGI / yr)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={projectedGrossIncome}
                  onChange={(e) => setProjectedGrossIncome(e.target.value)}
                  placeholder="e.g., 4680000"
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Vacancy &amp; Credit Loss (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={vacancyRatePct}
                  onChange={(e) => setVacancyRatePct(e.target.value)}
                  placeholder="e.g., 3.5"
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Projected Operating Expenses (OpEx / yr)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={projectedOperatingExpenses}
                  onChange={(e) => setProjectedOperatingExpenses(e.target.value)}
                  placeholder="e.g., 1590000"
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Projected NOI (blank = EGI - OpEx)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={projectedNoi}
                  onChange={(e) => setProjectedNoi(e.target.value)}
                  placeholder="Auto-calculated"
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  In-Place NOI (if existing asset)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={inPlaceNoi}
                  onChange={(e) => setInPlaceNoi(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Target Exit / Stabilized Cap Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={25}
                  step="0.05"
                  value={exitCapRatePct}
                  onChange={(e) => setExitCapRatePct(e.target.value)}
                  placeholder="e.g., 5.25"
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Current Occupancy (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={occupancyPct}
                  onChange={(e) => setOccupancyPct(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  WALT (Years)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={waltYears}
                  onChange={(e) => setWaltYears(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Construction / CapEx Budget & Physical Specs */}
          <div className="space-y-2.5 pt-3 border-t border-hairline">
            <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-semibold">
              3. Construction / CapEx Budget (CAD) &amp; Building Specs
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Land / Acquisition Cost
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={landAcquisitionCost}
                  onChange={(e) => setLandAcquisitionCost(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Hard Construction / Rehab
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={hardCosts}
                  onChange={(e) => setHardCosts(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Soft Costs &amp; Municipal DCs
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={softCosts}
                  onChange={(e) => setSoftCosts(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Financing &amp; Carry Costs
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={financingCarryCosts}
                  onChange={(e) => setFinancingCarryCosts(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  Contingency Reserve
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={contingencyAmount}
                  onChange={(e) => setContingencyAmount(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Building GFA (SF)</label>
                <input
                  type="number"
                  min={1}
                  value={squareFeet}
                  onChange={(e) => setSquareFeet(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Lot Area (SF)</label>
                <input
                  type="number"
                  min={0}
                  value={lotAreaSqFt}
                  onChange={(e) => setLotAreaSqFt(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Storeys</label>
                <input
                  type="number"
                  min={0}
                  value={storeys}
                  onChange={(e) => setStoreys(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Units</label>
                <input
                  type="number"
                  min={0}
                  value={units}
                  onChange={(e) => setUnits(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Zoning Code</label>
                <input
                  type="text"
                  value={zoningCode}
                  onChange={(e) => setZoningCode(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-hairline">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3.5 py-2 rounded-md text-xs text-ink-secondary hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? "Saving..." : "Save Project Statistics"}
            </button>
          </div>
        </form>
      )}

      {/* Top Executive KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="arch-card rounded-xl p-4">
          <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
            Total Project Cost
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-ink tabular-nums">
            {formatCurrency(stats.totalProjectCost, "CAD", true)}
          </p>
          <p className="text-xs text-ink-secondary font-mono mt-0.5">
            {stats.costPerSqFt ? `CA$${stats.costPerSqFt.toLocaleString("en-CA")}/SF` : "—"}
            {stats.costPerUnit
              ? ` · CA$${Math.round(stats.costPerUnit / 1000)}K/unit`
              : ""}
          </p>
        </div>

        <div className="arch-card rounded-xl p-4">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              Capital Stack
            </p>
            <span
              className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded font-semibold ${
                stats.isProjectedStack
                  ? "bg-brass-soft text-brass"
                  : "bg-pine-soft text-pine"
              }`}
            >
              {stats.isProjectedStack ? "Projected" : "Closed"}
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-mono font-bold text-ink tabular-nums">
            {stats.debtPctOfCost.toFixed(0)}%{" "}
            <span className="text-sm font-normal text-ink-muted">Debt</span> /{" "}
            {stats.equityPctOfCost.toFixed(0)}%{" "}
            <span className="text-sm font-normal text-ink-muted">Eq</span>
          </p>
          <p className="text-xs text-ink-secondary font-mono mt-0.5">
            {formatCurrency(stats.totalDebt, "CAD", true)} debt ·{" "}
            {formatCurrency(stats.totalEquity, "CAD", true)} equity
          </p>
        </div>

        <div className="arch-card rounded-xl p-4">
          <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
            Projected Stabilized NOI
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-pine tabular-nums">
            {stats.projectedNoi
              ? formatCurrency(stats.projectedNoi, "CAD", true)
              : stats.inPlaceNoi
                ? formatCurrency(stats.inPlaceNoi, "CAD", true)
                : "—"}
          </p>
          <p className="text-xs text-ink-secondary font-mono mt-0.5">
            {stats.yieldOnCostPct
              ? `${stats.yieldOnCostPct.toFixed(2)}% Yield on Cost`
              : stats.goingInCapRatePct
                ? `${stats.goingInCapRatePct.toFixed(2)}% Going-In Cap`
                : "Enter income & OpEx"}
          </p>
        </div>

        <div className="arch-card rounded-xl p-4">
          <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
            Coverage &amp; Value Creation
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-ink tabular-nums">
            {stats.dscr ? `${stats.dscr.toFixed(2)}x DSCR` : "—"}
          </p>
          <p className="text-xs text-ink-secondary font-mono mt-0.5">
            {stats.debtYieldPct ? `${stats.debtYieldPct.toFixed(1)}% Debt Yield` : ""}
            {stats.projectedValueCreation !== null
              ? `${stats.debtYieldPct ? " · " : ""}${
                  stats.projectedValueCreation >= 0 ? "+" : ""
                }${formatCurrency(stats.projectedValueCreation, "CAD", true)} value`
              : !stats.debtYieldPct
                ? "Add debt & NOI"
                : ""}
          </p>
        </div>
      </section>

      {/* Main 2-Column Analytical Grid: Capital Stack + Operating Pro-Forma */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* CAPITAL STACK CARD */}
        <section className="arch-card rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                Sources of Funds
              </p>
              <h3 className="text-base font-semibold text-ink mt-0.5">
                {stats.capitalStackLabel}
              </h3>
            </div>
            <span
              className={`text-[11px] font-mono px-2 py-0.5 rounded font-semibold ${
                stats.isProjectedStack
                  ? "bg-brass-soft text-brass"
                  : "bg-pine-soft text-pine"
              }`}
            >
              {stats.isProjectedStack ? "Pre-Close Estimate" : "Closed Financing"}
            </span>
          </div>

          {/* Visual Stacked Bar */}
          {stats.capitalStackLayers.length > 0 && (
            <div className="space-y-1.5">
              <div className="h-4 w-full rounded-full overflow-hidden flex bg-subtle">
                {stats.capitalStackLayers.map((layer) => (
                  <div
                    key={layer.key}
                    style={{ width: `${Math.max(layer.pctOfTotal, 3)}%` }}
                    className={`${layer.colorClass} h-full border-r border-white/40 last:border-r-0`}
                    title={`${layer.label}: ${formatCurrency(layer.amount, "CAD", true)} (${layer.pctOfTotal}%)`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-secondary">
                {stats.capitalStackLayers.map((layer) => (
                  <span key={layer.key} className="inline-flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-xs ${layer.colorClass}`} />
                    <span>
                      {layer.shortLabel} ({layer.pctOfTotal.toFixed(1)}%)
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Tabular Capital Stack Breakdown */}
          <div className="divide-y divide-hairline border-t border-b border-hairline text-xs">
            {stats.capitalStackLayers.map((layer) => (
              <div key={layer.key} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${layer.colorClass}`} />
                  <span className="font-medium text-ink truncate">{layer.label}</span>
                  {layer.detail && (
                    <span className="text-[11px] font-mono text-pine bg-pine-soft px-1.5 py-0.5 rounded shrink-0">
                      {layer.detail}
                    </span>
                  )}
                </div>
                <div className="text-right font-mono shrink-0">
                  <span className="font-semibold text-ink">
                    {formatCurrency(layer.amount, "CAD", true)}
                  </span>
                  <span className="text-ink-muted ml-2 w-12 inline-block">
                    {layer.pctOfTotal.toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
            <div className="py-2.5 flex items-center justify-between gap-3 font-semibold bg-canvas/60 px-2 rounded-b">
              <span className="text-ink">Total Capital Sources</span>
              <div className="text-right font-mono">
                <span className="text-ink">{formatCurrency(stats.totalSources, "CAD", true)}</span>
                <span className="text-pine ml-2 w-12 inline-block">100%</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            <div className="p-2.5 rounded-lg bg-canvas border border-hairline">
              <span className="text-[10px] font-mono uppercase text-ink-muted block">
                Est. Annual Debt Service (30yr)
              </span>
              <span className="font-mono font-semibold text-ink">
                {stats.estimatedAnnualDebtService
                  ? formatCurrency(stats.estimatedAnnualDebtService, "CAD", true)
                  : "All-Cash"}
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-canvas border border-hairline">
              <span className="text-[10px] font-mono uppercase text-ink-muted block">
                Debt Yield / DSCR
              </span>
              <span className="font-mono font-semibold text-ink">
                {stats.debtYieldPct ? `${stats.debtYieldPct.toFixed(2)}%` : "—"}
                {stats.dscr ? ` · ${stats.dscr.toFixed(2)}x` : ""}
              </span>
            </div>
          </div>
        </section>

        {/* PROJECTED INCOME & OPERATING EXPENSES PRO-FORMA CARD */}
        <section className="arch-card rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                Stabilized Operating Pro-Forma (Annual)
              </p>
              <h3 className="text-base font-semibold text-ink mt-0.5">
                Projected Income, Operating Expenses &amp; NOI
              </h3>
            </div>
            {stats.expenseRatioPct !== null && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-subtle text-ink-secondary">
                OpEx Ratio: {stats.expenseRatioPct.toFixed(1)}%
              </span>
            )}
          </div>

          {!stats.projectedGrossIncome && !stats.projectedOperatingExpenses && !stats.projectedNoi ? (
            <div className="p-5 rounded-lg bg-canvas border border-dashed border-hairline text-center space-y-2">
              <p className="text-xs text-ink-secondary">
                No projected income or operating expense figures entered yet.
              </p>
              <button
                type="button"
                onClick={startEditing}
                className="text-xs font-semibold text-pine hover:underline"
              >
                + Add Projected Income &amp; OpEx
              </button>
            </div>
          ) : (
            <div className="divide-y divide-hairline border-t border-b border-hairline text-xs">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-ink font-medium">Projected Gross Income (PGI)</span>
                <span className="font-mono font-semibold text-ink">
                  {stats.projectedGrossIncome
                    ? formatCurrency(stats.projectedGrossIncome, "CAD", false)
                    : "—"}
                </span>
              </div>
              {stats.vacancyLoss !== null && (
                <div className="py-2.5 flex items-center justify-between text-ink-secondary">
                  <span>Less: Vacancy &amp; Credit Loss ({stats.vacancyRatePct.toFixed(1)}%)</span>
                  <span className="font-mono text-[#a63a2b]">
                    -{formatCurrency(stats.vacancyLoss, "CAD", false)}
                  </span>
                </div>
              )}
              {stats.effectiveGrossIncome !== null && (
                <div className="py-2.5 flex items-center justify-between font-medium">
                  <span className="text-ink">Effective Gross Income (EGI)</span>
                  <span className="font-mono text-ink">
                    {formatCurrency(stats.effectiveGrossIncome, "CAD", false)}
                  </span>
                </div>
              )}
              <div className="py-2.5 flex items-center justify-between text-ink-secondary">
                <div>
                  <span>Less: Projected Operating Expenses (OpEx)</span>
                  {(stats.opExPerSqFt || stats.opExPerUnit) && (
                    <span className="block text-[10px] font-mono text-ink-muted">
                      {stats.opExPerSqFt ? `CA$${stats.opExPerSqFt.toFixed(2)}/SF` : ""}
                      {stats.opExPerSqFt && stats.opExPerUnit ? " · " : ""}
                      {stats.opExPerUnit
                        ? `CA$${stats.opExPerUnit.toLocaleString("en-CA")}/unit`
                        : ""}
                    </span>
                  )}
                </div>
                <span className="font-mono text-[#a63a2b]">
                  {stats.projectedOperatingExpenses
                    ? `-${formatCurrency(stats.projectedOperatingExpenses, "CAD", false)}`
                    : "—"}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between font-semibold bg-pine-soft/45 px-2 rounded-b">
                <span className="text-pine">Projected Stabilized NOI</span>
                <div className="text-right font-mono">
                  <span className="text-pine text-sm">
                    {stats.projectedNoi
                      ? formatCurrency(stats.projectedNoi, "CAD", false)
                      : "—"}
                  </span>
                  {stats.yieldOnCostPct && (
                    <span className="block text-[10px] text-ink-secondary font-normal">
                      {stats.yieldOnCostPct.toFixed(2)}% Yield on Cost
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Valuation & In-Place Comparison Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-2.5 rounded-lg bg-canvas border border-hairline">
              <span className="text-[10px] font-mono uppercase text-ink-muted block">
                In-Place NOI
              </span>
              <span className="font-mono font-semibold text-ink">
                {stats.inPlaceNoi ? formatCurrency(stats.inPlaceNoi, "CAD", true) : "N/A (Pre-Stab)"}
              </span>
              {stats.goingInCapRatePct && (
                <span className="block text-[10px] font-mono text-pine">
                  {stats.goingInCapRatePct.toFixed(2)}% Going-In Cap
                </span>
              )}
            </div>
            <div className="p-2.5 rounded-lg bg-canvas border border-hairline">
              <span className="text-[10px] font-mono uppercase text-ink-muted block">
                Stabilized Value
              </span>
              <span className="font-mono font-semibold text-ink">
                {stats.projectedStabilizedValue
                  ? formatCurrency(stats.projectedStabilizedValue, "CAD", true)
                  : "—"}
              </span>
              {stats.exitCapRatePct && (
                <span className="block text-[10px] font-mono text-ink-muted">
                  @ {stats.exitCapRatePct.toFixed(2)}% Exit Cap
                </span>
              )}
            </div>
            <div className="p-2.5 rounded-lg bg-canvas border border-hairline col-span-2 sm:col-span-1">
              <span className="text-[10px] font-mono uppercase text-ink-muted block">
                Projected Value Gain
              </span>
              <span
                className={`font-mono font-semibold ${
                  stats.projectedValueCreation !== null && stats.projectedValueCreation >= 0
                    ? "text-pine"
                    : "text-ink"
                }`}
              >
                {stats.projectedValueCreation !== null
                  ? `${stats.projectedValueCreation >= 0 ? "+" : ""}${formatCurrency(
                      stats.projectedValueCreation,
                      "CAD",
                      true
                    )}`
                  : "—"}
              </span>
              {stats.projectedProfitMarginPct !== null && (
                <span className="block text-[10px] font-mono text-pine">
                  {stats.projectedProfitMarginPct >= 0 ? "+" : ""}
                  {stats.projectedProfitMarginPct.toFixed(1)}% on Cost
                </span>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* CONSTRUCTION / CAPEX BUDGET + PHYSICAL PROPERTY SPECS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 arch-card rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-brass font-semibold flex items-center gap-1.5">
                <Hammer className="w-3.5 h-3.5" />
                Uses of Funds
              </p>
              <h3 className="text-base font-semibold text-ink mt-0.5">
                Construction &amp; CapEx Budget Breakdown
              </h3>
            </div>
            {stats.hardCostPerSqFt && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-brass-soft text-brass font-semibold">
                Hard Costs: CA${stats.hardCostPerSqFt.toLocaleString("en-CA")}/SF
                {stats.contingencyPctOfHard ? ` · ${stats.contingencyPctOfHard}% Contingency` : ""}
              </span>
            )}
          </div>

          {!stats.hasConstructionBudget ? (
            <div className="p-5 rounded-lg bg-canvas border border-dashed border-hairline text-center space-y-2">
              <p className="text-xs text-ink-secondary">
                No itemized construction or CapEx budget entered yet (total basis currently tracked
                at {formatCurrency(project.purchasePrice, "CAD", true)}).
              </p>
              <button
                type="button"
                onClick={startEditing}
                className="text-xs font-semibold text-pine hover:underline"
              >
                + Add Construction / CapEx Budget
              </button>
            </div>
          ) : (
            <>
              {/* Proportional Budget Bar */}
              <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-subtle">
                {stats.constructionBudgetLines.map((line) => (
                  <div
                    key={line.key}
                    style={{ width: `${Math.max(line.pctOfBudget, 3)}%` }}
                    className={`${line.colorClass} h-full border-r border-white/40 last:border-r-0`}
                    title={`${line.label}: ${formatCurrency(line.amount, "CAD", true)} (${line.pctOfBudget}%)`}
                  />
                ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-hairline text-[10px] font-mono uppercase text-ink-muted">
                      <th className="text-left py-2 font-medium">Budget Category</th>
                      <th className="text-right py-2 font-medium">Amount (CAD)</th>
                      <th className="text-right py-2 font-medium">Per SF</th>
                      <th className="text-right py-2 font-medium">% of Budget</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {stats.constructionBudgetLines.map((line) => (
                      <tr key={line.key}>
                        <td className="py-2.5 text-ink font-medium flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${line.colorClass}`} />
                          {line.label}
                        </td>
                        <td className="py-2.5 text-right font-mono font-semibold text-ink">
                          {formatCurrency(line.amount, "CAD", false)}
                        </td>
                        <td className="py-2.5 text-right font-mono text-ink-secondary">
                          {line.perSqFt ? `CA$${line.perSqFt.toLocaleString("en-CA")}` : "—"}
                        </td>
                        <td className="py-2.5 text-right font-mono text-ink-muted">
                          {line.pctOfBudget.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-hairline bg-canvas/60 font-semibold">
                      <td className="py-2.5 pl-2 text-ink">Total Budgeted Project Uses</td>
                      <td className="py-2.5 text-right font-mono text-ink">
                        {formatCurrency(stats.constructionBudgetTotal, "CAD", false)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-pine">
                        {stats.costPerSqFt ? `CA$${stats.costPerSqFt.toLocaleString("en-CA")}` : "—"}
                      </td>
                      <td className="py-2.5 text-right font-mono text-pine">100.0%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </section>

        {/* Physical Building & Site Statistics Card */}
        <section className="lg:col-span-4 arch-card rounded-xl p-5 space-y-3.5">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted font-semibold flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-pine" />
              Physical &amp; Site Profile
            </p>
            <h3 className="text-base font-semibold text-ink mt-0.5">General Property Specs</h3>
          </div>

          <dl className="divide-y divide-hairline text-xs">
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-ink-muted">Gross Floor Area (GFA)</dt>
              <dd className="font-mono font-semibold text-ink">
                {project.squareFeet.toLocaleString("en-CA")} SF
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-ink-muted">Site / Lot Area</dt>
              <dd className="font-mono font-semibold text-ink">
                {project.lotAreaSqFt ? `${project.lotAreaSqFt.toLocaleString("en-CA")} SF` : "—"}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-ink-muted">Density (FSR / FSI)</dt>
              <dd className="font-mono font-semibold text-ink">
                {stats.fsr ? `${stats.fsr.toFixed(2)}x` : "—"}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-ink-muted">Storeys / Units</dt>
              <dd className="font-mono font-semibold text-ink">
                {project.storeys ? `${project.storeys} storeys` : "—"}
                {project.units ? ` · ${project.units} units` : ""}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-ink-muted">Zoning Designation</dt>
              <dd className="font-mono font-semibold text-ink">{project.zoningCode || "—"}</dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-ink-muted">Occupancy / WALT</dt>
              <dd className="font-mono font-semibold text-ink">
                {project.occupancyPct !== null && project.occupancyPct !== undefined
                  ? `${project.occupancyPct.toFixed(1)}%`
                  : "—"}
                {project.waltYears ? ` · ${project.waltYears.toFixed(1)} yrs` : ""}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Standalone Verified Statistics Sync Section (Kept Separate from Vault File Uploads) */}
      <section className="arch-card rounded-xl p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              Verified Profile Statistics Sync (Separate from File Uploads)
            </p>
            <h3 className="text-base font-semibold text-ink mt-0.5">
              Sync Verified Operating &amp; Building Statistics to Project Profile
            </h3>
            <p className="text-xs text-ink-secondary">
              Optionally scan a CSV/JSON/TXT rent roll or spec sheet to auto-fill these 5 verified
              figures, or edit and sync them directly without uploading a Vault document.
            </p>
          </div>
          <a
            href="/samples/sample-canadian-rent-roll.csv"
            download
            className="inline-flex items-center gap-1 text-xs font-medium text-pine hover:underline shrink-0 self-start sm:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            Sample Rent Roll CSV
          </a>
        </div>

        <form onSubmit={handleSyncVerifiedStats} className="space-y-3">
          <div className="p-3 rounded-lg bg-canvas border border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="text-xs font-medium text-ink-secondary shrink-0">
              Auto-Extract from CSV / JSON / TXT (optional):
            </label>
            <input
              type="file"
              accept=".csv,.tsv,.txt,.json"
              onChange={(e) => handleScanStatsFile(e.target.files?.[0] ?? null)}
              className="w-full sm:w-auto text-xs text-ink-secondary file:mr-3 file:py-1 file:px-2.5 file:rounded file:border file:border-hairline file:text-xs file:font-medium file:bg-surface file:text-ink hover:file:bg-subtle"
            />
          </div>

          {syncNotice && (
            <div className="flex items-start gap-2 text-xs text-pine bg-pine-soft px-3 py-2 rounded-md border border-[#c3dad2]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{syncNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div>
              <label className="block text-[10px] text-ink-muted mb-1">Building GFA (SF)</label>
              <input
                type="number"
                step={1}
                value={syncGfa}
                onChange={(e) => setSyncGfa(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-hairline bg-canvas text-ink"
              />
            </div>
            <div>
              <label className="block text-[10px] text-ink-muted mb-1">Units</label>
              <input
                type="number"
                step={1}
                value={syncUnits}
                onChange={(e) => setSyncUnits(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-hairline bg-canvas text-ink"
              />
            </div>
            <div>
              <label className="block text-[10px] text-ink-muted mb-1">In-Place NOI (CAD)</label>
              <input
                type="number"
                step={1}
                value={syncNoi}
                onChange={(e) => setSyncNoi(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-hairline bg-canvas text-ink"
              />
            </div>
            <div>
              <label className="block text-[10px] text-ink-muted mb-1">Occupancy (%)</label>
              <input
                type="number"
                step="0.1"
                value={syncOccupancy}
                onChange={(e) => setSyncOccupancy(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-hairline bg-canvas text-ink"
              />
            </div>
            <div>
              <label className="block text-[10px] text-ink-muted mb-1">WALT (Yrs)</label>
              <input
                type="number"
                step="0.1"
                value={syncWalt}
                onChange={(e) => setSyncWalt(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-hairline bg-canvas text-ink"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={syncingStats}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {syncingStats ? "Syncing..." : "Sync Verified Statistics to Project Profile"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
