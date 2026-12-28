"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Hammer,
  Inbox,
  Layers,
  Map as MapIcon,
  Plus,
  Save,
  Scale,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import { formatCurrency } from "@/lib/constants";
import { computeProjectStatistics, usesLabel } from "@/lib/project-statistics";
import {
  ENTITLEMENT_STATUSES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  LEASE_TYPES,
  PHASE_STATUSES,
  formatYearMonth,
  labelFor,
  parseStatisticsDetail,
  remainingTermYears,
  resolveProfileMode,
  summarizeDevelopment,
  summarizeLeases,
  type DevelopmentPhase,
  type DevelopmentProgram,
  type ExpenseCategoryKey,
  type InPlaceLease,
  type IncomeCategoryKey,
  type LeaseType,
  type ProjectStatisticsDetail,
  type StatisticsProfileMode,
} from "@/lib/project-statistics-detail";
import { parseProjectDocumentText } from "@/lib/document-parser";
import { StatisticsUpdatesPanel } from "./StatisticsUpdatesPanel";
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

function pct(part: number, whole: number | null | undefined): string {
  if (!whole || whole <= 0) return "—";
  return `${((part / whole) * 100).toFixed(1)}%`;
}

let idCounter = 0;
function localId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}`;
}

const inputCls =
  "w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink font-mono";
const cellInputCls =
  "w-full px-2 py-1 rounded border border-hairline bg-canvas text-ink text-[11px]";
const sectionLabelCls =
  "text-[11px] font-mono uppercase tracking-wider text-pine font-semibold";

function MoneyField({
  label,
  value,
  onChange,
  placeholder,
  step = "any",
  max,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  step?: string;
  max?: number;
}) {
  return (
    <div>
      <label className="block text-[11px] text-ink-secondary mb-1">{label}</label>
      <input
        type="number"
        min={0}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={inputCls}
      />
    </div>
  );
}

function DetailNumField({
  label,
  value,
  onChange,
  placeholder,
  step = "any",
}: {
  label: string;
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  placeholder?: string;
  step?: string;
}) {
  return (
    <div>
      <label className="block text-[11px] text-ink-secondary mb-1">{label}</label>
      <input
        type="number"
        min={0}
        step={step}
        value={value ?? ""}
        onChange={(e) => onChange(parseOptionalNumber(e.target.value))}
        placeholder={placeholder}
        className={inputCls}
      />
    </div>
  );
}

function cloneDetail(d: ProjectStatisticsDetail): ProjectStatisticsDetail {
  return {
    profileMode: d.profileMode,
    netLeasableAreaSqFt: d.netLeasableAreaSqFt,
    income: { ...d.income },
    expenses: { ...d.expenses },
    leases: d.leases.map((l) => ({ ...l })),
    development: { ...d.development },
    futurePhases: d.futurePhases.map((p) => ({ ...p })),
  };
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

  const [showRelatedUpdates, setShowRelatedUpdates] = useState(false);
  const [pendingRelatedCount, setPendingRelatedCount] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`/api/projects/${project.id}/stat-proposals`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.proposals) return;
        const count = (data.proposals as { status: string }[]).filter(
          (p) => p.status === "PENDING"
        ).length;
        setPendingRelatedCount(count);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [project.id, project.statisticsDetail, project.statsAutoApply]);

  const savedDetail = useMemo(
    () => parseStatisticsDetail(project.statisticsDetail),
    [project.statisticsDetail]
  );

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

  // Itemized detail draft (income categories, expense items, leases, development program)
  const [draftDetail, setDraftDetail] = useState<ProjectStatisticsDetail>(() =>
    cloneDetail(savedDetail)
  );
  const draftMode: StatisticsProfileMode = resolveProfileMode(draftDetail, project);

  function setIncome(key: IncomeCategoryKey, v: number | null) {
    setDraftDetail((d) => {
      const income = { ...d.income };
      if (v === null || v <= 0) delete income[key];
      else income[key] = v;
      return { ...d, income };
    });
  }
  function setExpense(key: ExpenseCategoryKey, v: number | null) {
    setDraftDetail((d) => {
      const expenses = { ...d.expenses };
      if (v === null || v <= 0) delete expenses[key];
      else expenses[key] = v;
      return { ...d, expenses };
    });
  }
  function setDev<K extends keyof DevelopmentProgram>(key: K, v: DevelopmentProgram[K]) {
    setDraftDetail((d) => ({ ...d, development: { ...d.development, [key]: v } }));
  }
  function updateLease(id: string, patch: Partial<InPlaceLease>) {
    setDraftDetail((d) => ({
      ...d,
      leases: d.leases.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  }
  function addLease() {
    setDraftDetail((d) => ({
      ...d,
      leases: [
        ...d.leases,
        {
          id: localId("lease"),
          tenant: "",
          suite: "",
          leaseType: project.assetClass === "MULTIFAMILY" ? "RESIDENTIAL" : "COMMERCIAL",
          areaSqFt: null,
          annualRent: null,
          startDate: "",
          expiryDate: "",
        },
      ],
    }));
  }
  function removeLease(id: string) {
    setDraftDetail((d) => ({ ...d, leases: d.leases.filter((l) => l.id !== id) }));
  }
  function updatePhase(id: string, patch: Partial<DevelopmentPhase>) {
    setDraftDetail((d) => ({
      ...d,
      futurePhases: d.futurePhases.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  }
  function addPhase() {
    setDraftDetail((d) => ({
      ...d,
      futurePhases: [
        ...d.futurePhases,
        {
          id: localId("phase"),
          name: `Phase ${d.futurePhases.length + 2}`,
          use: "",
          gfaSqFt: null,
          units: null,
          estimatedCost: null,
          targetStart: "",
          status: "CONCEPT",
        },
      ],
    }));
  }
  function removePhase(id: string) {
    setDraftDetail((d) => ({ ...d, futurePhases: d.futurePhases.filter((p) => p.id !== id) }));
  }

  const draftLeaseSummary = useMemo(
    () => summarizeLeases(draftDetail.leases),
    [draftDetail.leases]
  );

  function applyRentRollToIncome() {
    const s = draftLeaseSummary;
    setDraftDetail((d) => {
      const income = { ...d.income };
      for (const key of ["RESIDENTIAL_RENT", "COMMERCIAL_RENT", "PARKING"] as const) {
        delete income[key];
      }
      for (const [k, v] of Object.entries(s.suggestedIncome)) {
        if (k === "OTHER_INCOME") continue; // keep manually entered ancillary income
        income[k as IncomeCategoryKey] = v as number;
      }
      return { ...d, income };
    });
    if (s.waltYears !== null) setWaltYears(String(s.waltYears));
  }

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
    setDraftDetail(cloneDetail(savedDetail));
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
      propertyCategory: project.propertyCategory,
      statisticsDetail: draftDetail,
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
    draftDetail,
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

  const isDev = stats.profileMode === "DEVELOPMENT";
  const viewDetail = stats.detail;
  const leaseSummary = useMemo(() => summarizeLeases(viewDetail.leases), [viewDetail.leases]);
  const viewSquareFeet = editing
    ? parseOptionalNumber(squareFeet) ?? project.squareFeet
    : project.squareFeet;
  const viewUnits = editing ? parseOptionalNumber(units) : project.units;
  const devSummary = summarizeDevelopment(viewDetail, {
    squareFeet: viewSquareFeet,
    lotAreaSqFt: editing ? parseOptionalNumber(lotAreaSqFt) : project.lotAreaSqFt,
    units: viewUnits,
    landAcquisitionCost: editing
      ? parseOptionalNumber(landAcquisitionCost)
      : project.landAcquisitionCost,
    purchasePrice: editing
      ? parseOptionalNumber(purchasePrice) ?? project.purchasePrice
      : project.purchasePrice,
  });

  // Uses of funds: itemized budget, or the purchase price as a single line
  const usesLines = stats.hasConstructionBudget
    ? stats.constructionBudgetLines.map((l) => ({
        key: l.key,
        label: l.label,
        amount: l.amount,
        colorClass: l.colorClass,
      }))
    : stats.totalProjectCost > 0
      ? [
          {
            key: "LAND",
            label: usesLabel("LAND", stats.profileMode),
            amount: stats.totalProjectCost,
            colorClass: "bg-pine",
          },
        ]
      : [];
  const totalUses = usesLines.reduce((s, l) => s + l.amount, 0);
  const sourcesMinusUses = stats.totalSources - totalUses;

  // Expense per unit (residential) or per SF (commercial)
  const perBasis = (amount: number): string => {
    if (viewUnits && viewUnits > 0) return `CA$${Math.round(amount / viewUnits).toLocaleString("en-CA")}`;
    if (viewSquareFeet > 0) return `CA$${(amount / viewSquareFeet).toFixed(2)}`;
    return "—";
  };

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
          projectedNoi:
            stats.incomeIsItemized || stats.expensesAreItemized
              ? stats.projectedNoi
              : parseOptionalNumber(projectedNoi),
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
          statisticsDetail: draftDetail,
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

  const incomeTotalDraft = INCOME_CATEGORIES.reduce(
    (s, c) => s + (draftDetail.income[c.key] ?? 0),
    0
  );
  const expenseTotalDraft = EXPENSE_CATEGORIES.reduce(
    (s, c) => s + (draftDetail.expenses[c.key] ?? 0),
    0
  );

  return (
    <div className="space-y-5">
      {/* Top Executive KPI Cards — directly below the hero / Project Management row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="arch-card rounded-xl p-4">
          <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
            {isDev ? "Total Development Cost" : "Total Project Cost"}
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-ink tabular-nums">
            {formatCurrency(stats.totalProjectCost, "CAD", true)}
          </p>
          <p className="text-xs text-ink-secondary font-mono mt-0.5">
            {stats.costPerSqFt ? `CA$${stats.costPerSqFt.toLocaleString("en-CA")}/SF` : "—"}
            {stats.costPerUnit ? ` · CA$${Math.round(stats.costPerUnit / 1000)}K/unit` : ""}
          </p>
        </div>

        <div className="arch-card rounded-xl p-4">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              Capital Stack
            </p>
            <span
              className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded font-semibold ${
                stats.isProjectedStack ? "bg-brass-soft text-brass" : "bg-pine-soft text-pine"
              }`}
            >
              {stats.isProjectedStack ? "Projected" : "Closed"}
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-mono font-bold text-ink tabular-nums">
            {stats.debtPctOfCost.toFixed(0)}%{" "}
            <span className="text-sm font-normal text-ink-muted">{isDev ? "LTC" : "Debt"}</span> /{" "}
            {stats.equityPctOfCost.toFixed(0)}%{" "}
            <span className="text-sm font-normal text-ink-muted">Eq</span>
          </p>
          <p className="text-xs text-ink-secondary font-mono mt-0.5">
            {formatCurrency(stats.totalDebt, "CAD", true)} debt ·{" "}
            {formatCurrency(stats.totalEquity, "CAD", true)} equity
          </p>
        </div>

        {isDev ? (
          <div className="arch-card rounded-xl p-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              Land Basis
            </p>
            <p className="mt-1.5 text-2xl font-mono font-bold text-ink tabular-nums">
              {devSummary.landCostPerBuildableSf
                ? `CA$${devSummary.landCostPerBuildableSf.toLocaleString("en-CA")}`
                : "—"}
              <span className="text-sm font-normal text-ink-muted"> /buildable SF</span>
            </p>
            <p className="text-xs text-ink-secondary font-mono mt-0.5">
              {devSummary.landCostPerUnit
                ? `CA$${Math.round(devSummary.landCostPerUnit / 1000)}K/door`
                : "Add units"}
              {viewDetail.development.entitlementStatus
                ? ` · ${labelFor(ENTITLEMENT_STATUSES, viewDetail.development.entitlementStatus)}`
                : ""}
            </p>
          </div>
        ) : (
          <div className="arch-card rounded-xl p-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              In-Place Leases
            </p>
            <p className="mt-1.5 text-2xl font-mono font-bold text-ink tabular-nums">
              {leaseSummary.leaseCount > 0
                ? formatCurrency(leaseSummary.totalAnnualRent, "CAD", true)
                : "—"}
              <span className="text-sm font-normal text-ink-muted"> /yr</span>
            </p>
            <p className="text-xs text-ink-secondary font-mono mt-0.5">
              {leaseSummary.leaseCount > 0
                ? `${leaseSummary.leaseCount} leases${
                    leaseSummary.waltYears !== null
                      ? ` · ${leaseSummary.waltYears.toFixed(1)} yr WALT`
                      : ""
                  }`
                : "Add rent roll"}
              {project.occupancyPct !== null && project.occupancyPct !== undefined
                ? ` · ${project.occupancyPct.toFixed(0)}% occ.`
                : ""}
            </p>
          </div>
        )}

        <div className="arch-card rounded-xl p-4">
          <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
            {isDev ? "Stabilized NOI" : "NOI & Coverage"}
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-pine tabular-nums">
            {stats.projectedNoi
              ? formatCurrency(stats.projectedNoi, "CAD", true)
              : stats.inPlaceNoi
                ? formatCurrency(stats.inPlaceNoi, "CAD", true)
                : "—"}
          </p>
          <p className="text-xs text-ink-secondary font-mono mt-0.5">
            {isDev
              ? stats.yieldOnCostPct
                ? `${stats.yieldOnCostPct.toFixed(2)}% Yield on Cost`
                : "Enter income & OpEx"
              : [
                  stats.goingInCapRatePct ? `${stats.goingInCapRatePct.toFixed(2)}% Cap` : null,
                  stats.dscr ? `${stats.dscr.toFixed(2)}x DSCR` : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Enter income & OpEx"}
          </p>
        </div>
      </section>

      {/* Compact Action Strip: General Project Statistics & Related Party Updates */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono uppercase tracking-wider text-pine font-semibold inline-flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5" />
            Underwriting &amp; Financial Profile (CAD)
          </span>
          <span
            className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
              isDev ? "bg-brass-soft text-brass" : "bg-pine-soft text-pine"
            }`}
          >
            {isDev ? "Land / Development Profile" : "Existing Property Profile"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRelatedUpdates((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
              showRelatedUpdates
                ? "bg-pine text-white border-pine"
                : "bg-surface text-ink border-hairline hover:border-pine/50"
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            <span>Related Party Updates</span>
            {pendingRelatedCount > 0 && (
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                  showRelatedUpdates ? "bg-white/20 text-white" : "bg-brass-soft text-brass"
                }`}
              >
                {pendingRelatedCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => (editing ? setEditing(false) : startEditing())}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              editing
                ? "bg-subtle text-ink hover:bg-muted"
                : "bg-pine text-white hover:bg-pine-hover shadow-xs"
            }`}
          >
            {editing ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
            {editing ? "Close Statistics Editor" : "General Project Statistics"}
          </button>
        </div>
      </div>

      {savedBanner && (
        <div className="p-3 rounded-lg bg-pine-soft border border-[#c3dad2] text-xs font-medium text-pine flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Project underwriting statistics updated and synced across your deal room.</span>
        </div>
      )}

      {/* Expandable Statistics from Related Parties panel */}
      {showRelatedUpdates && (
        <StatisticsUpdatesPanel project={project} onRefresh={onRefresh} />
      )}

      {/* Inline Statistics Editor */}
      {editing && (
        <form onSubmit={handleSave} className="arch-card rounded-xl p-5 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-hairline">
            <p className="text-sm font-semibold text-ink">
              Update General Project Statistics &amp; Underwriting
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-md border border-hairline bg-canvas p-0.5">
                <button
                  type="button"
                  onClick={() => setDraftDetail((d) => ({ ...d, profileMode: "DEVELOPMENT" }))}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                    draftMode === "DEVELOPMENT"
                      ? "bg-brass-soft text-brass"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Land / Development
                </button>
                <button
                  type="button"
                  onClick={() => setDraftDetail((d) => ({ ...d, profileMode: "INCOME_PROPERTY" }))}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                    draftMode === "INCOME_PROPERTY"
                      ? "bg-pine text-white"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Existing Property
                </button>
              </div>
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
          </div>

          {/* Section 1: Sources & Uses side by side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-2.5">
              <p className={sectionLabelCls}>
                1a. Sources — {capitalStackMode === "PROJECTED" ? "Projected" : "Closed"} Capital
                Stack (CAD)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <MoneyField
                  label={isDev ? "Senior Construction Debt" : "Senior Mortgage Debt"}
                  value={seniorDebtAmount}
                  onChange={setSeniorDebtAmount}
                  placeholder="e.g., 34000000"
                />
                <MoneyField
                  label="Senior Debt Interest Rate (%)"
                  value={seniorDebtRate}
                  onChange={setSeniorDebtRate}
                  placeholder="e.g., 5.10"
                  step="0.05"
                  max={25}
                />
                <MoneyField
                  label="Mezzanine / 2nd Mortgage / VTB"
                  value={mezzanineDebtAmount}
                  onChange={setMezzanineDebtAmount}
                  placeholder="Optional"
                />
                <MoneyField
                  label="JV / Preferred LP Equity"
                  value={preferredEquityAmount}
                  onChange={setPreferredEquityAmount}
                  placeholder="Optional"
                />
                <MoneyField
                  label="Sponsor / Owner Equity (blank = auto-balance)"
                  value={sponsorEquityAmount}
                  onChange={setSponsorEquityAmount}
                  placeholder="Auto-calculated balance"
                />
              </div>
            </div>
            <div className="space-y-2.5">
              <p className={sectionLabelCls}>
                1b. Uses — {draftMode === "DEVELOPMENT" ? "Development Budget" : "Acquisition & CapEx"}{" "}
                (CAD)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <MoneyField
                  label="Total Project Basis (used when Uses are not itemized)"
                  value={purchasePrice}
                  onChange={setPurchasePrice}
                />
                <MoneyField
                  label={usesLabel("LAND", draftMode)}
                  value={landAcquisitionCost}
                  onChange={setLandAcquisitionCost}
                />
                <MoneyField
                  label={usesLabel("HARD", draftMode)}
                  value={hardCosts}
                  onChange={setHardCosts}
                />
                <MoneyField
                  label={usesLabel("SOFT", draftMode)}
                  value={softCosts}
                  onChange={setSoftCosts}
                />
                <MoneyField
                  label={usesLabel("FINANCING", draftMode)}
                  value={financingCarryCosts}
                  onChange={setFinancingCarryCosts}
                />
                <MoneyField
                  label={usesLabel("CONTINGENCY", draftMode)}
                  value={contingencyAmount}
                  onChange={setContingencyAmount}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Income & Expenses by category */}
          <div className="space-y-2.5 pt-3 border-t border-hairline">
            <p className={sectionLabelCls}>
              2. {draftMode === "DEVELOPMENT" ? "Projected Stabilized" : "Annual"} Income &amp;
              Operating Expenses by Category (CAD / yr)
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-ink">Income</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {INCOME_CATEGORIES.map((c) => (
                    <DetailNumField
                      key={c.key}
                      label={c.label}
                      value={draftDetail.income[c.key]}
                      onChange={(v) => setIncome(c.key, v)}
                    />
                  ))}
                  <MoneyField
                    label="Vacancy & Credit Loss (%)"
                    value={vacancyRatePct}
                    onChange={setVacancyRatePct}
                    placeholder="e.g., 3.5"
                    step="0.1"
                    max={100}
                  />
                  <div className="flex flex-col justify-end">
                    <span className="text-[11px] text-ink-secondary mb-1">Gross Income (sum)</span>
                    <span className="px-3 py-1.5 rounded bg-subtle font-mono font-semibold text-ink">
                      {incomeTotalDraft > 0 ? formatCurrency(incomeTotalDraft, "CAD", false) : "—"}
                    </span>
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-ink">Operating Expenses</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {EXPENSE_CATEGORIES.map((c) => (
                    <DetailNumField
                      key={c.key}
                      label={c.label}
                      value={draftDetail.expenses[c.key]}
                      onChange={(v) => setExpense(c.key, v)}
                    />
                  ))}
                  <div className="flex flex-col justify-end">
                    <span className="text-[11px] text-ink-secondary mb-1">Total OpEx (sum)</span>
                    <span className="px-3 py-1.5 rounded bg-subtle font-mono font-semibold text-ink">
                      {expenseTotalDraft > 0
                        ? formatCurrency(expenseTotalDraft, "CAD", false)
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              {incomeTotalDraft === 0 && (
                <MoneyField
                  label="Gross Income Total (if not itemized)"
                  value={projectedGrossIncome}
                  onChange={setProjectedGrossIncome}
                  placeholder="e.g., 4680000"
                />
              )}
              {expenseTotalDraft === 0 && (
                <MoneyField
                  label="OpEx Total (if not itemized)"
                  value={projectedOperatingExpenses}
                  onChange={setProjectedOperatingExpenses}
                  placeholder="e.g., 1590000"
                />
              )}
              {incomeTotalDraft === 0 && expenseTotalDraft === 0 && (
                <MoneyField
                  label="Projected NOI (blank = EGI - OpEx)"
                  value={projectedNoi}
                  onChange={setProjectedNoi}
                  placeholder="Auto-calculated"
                />
              )}
              <MoneyField
                label={draftMode === "DEVELOPMENT" ? "Current NOI (if income-producing)" : "In-Place NOI"}
                value={inPlaceNoi}
                onChange={setInPlaceNoi}
              />
              <MoneyField
                label="Target Exit / Stabilized Cap Rate (%)"
                value={exitCapRatePct}
                onChange={setExitCapRatePct}
                placeholder="e.g., 5.25"
                step="0.05"
                max={25}
              />
              {draftMode === "INCOME_PROPERTY" && (
                <>
                  <MoneyField
                    label="Current Occupancy (%)"
                    value={occupancyPct}
                    onChange={setOccupancyPct}
                    step="0.1"
                    max={100}
                  />
                  <MoneyField
                    label="WALT (Years)"
                    value={waltYears}
                    onChange={setWaltYears}
                    step="0.1"
                  />
                </>
              )}
            </div>
          </div>

          {/* Section 3: Type-specific — development program & future projects, or in-place leases */}
          {draftMode === "DEVELOPMENT" ? (
            <div className="space-y-3 pt-3 border-t border-hairline">
              <p className={sectionLabelCls}>3. Development Program, Entitlements &amp; Schedule</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-ink-secondary mb-1">
                    Proposed / Target Zoning
                  </label>
                  <input
                    type="text"
                    value={draftDetail.development.proposedZoning}
                    onChange={(e) => setDev("proposedZoning", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-ink-secondary mb-1">
                    Entitlement Status
                  </label>
                  <select
                    value={draftDetail.development.entitlementStatus}
                    onChange={(e) => setDev("entitlementStatus", e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Select…</option>
                    {ENTITLEMENT_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <DetailNumField
                  label="Permitted FSR / FSI"
                  value={draftDetail.development.permittedFsr}
                  onChange={(v) => setDev("permittedFsr", v)}
                  step="0.01"
                />
                <DetailNumField
                  label="Parking Stalls"
                  value={draftDetail.development.parkingStalls}
                  onChange={(v) => setDev("parkingStalls", v)}
                  step="1"
                />
                <DetailNumField
                  label="Residential GFA (SF)"
                  value={draftDetail.development.residentialGfaSqFt}
                  onChange={(v) => setDev("residentialGfaSqFt", v)}
                  step="1"
                />
                <DetailNumField
                  label="Commercial / Retail GFA (SF)"
                  value={draftDetail.development.commercialGfaSqFt}
                  onChange={(v) => setDev("commercialGfaSqFt", v)}
                  step="1"
                />
                <div>
                  <label className="block text-[11px] text-ink-secondary mb-1">
                    Construction Start
                  </label>
                  <input
                    type="month"
                    value={draftDetail.development.constructionStart}
                    onChange={(e) => setDev("constructionStart", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <DetailNumField
                    label="Build (months)"
                    value={draftDetail.development.constructionMonths}
                    onChange={(v) => setDev("constructionMonths", v)}
                    step="1"
                  />
                  <DetailNumField
                    label="Lease-Up (months)"
                    value={draftDetail.development.leaseUpMonths}
                    onChange={(v) => setDev("leaseUpMonths", v)}
                    step="1"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold text-ink">Future Projects / Phases</p>
                  <button
                    type="button"
                    onClick={addPhase}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline"
                  >
                    <Plus className="w-3 h-3" /> Add Future Project
                  </button>
                </div>
                {draftDetail.futurePhases.length === 0 ? (
                  <p className="text-[11px] text-ink-muted">
                    No future projects yet. Add later phases, adjacent assemblies or pipeline
                    projects planned for this land.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px]">
                      <thead>
                        <tr className="text-[10px] font-mono uppercase text-ink-muted text-left">
                          <th className="py-1 pr-2 font-medium">Name</th>
                          <th className="py-1 pr-2 font-medium">Use</th>
                          <th className="py-1 pr-2 font-medium">GFA (SF)</th>
                          <th className="py-1 pr-2 font-medium">Units</th>
                          <th className="py-1 pr-2 font-medium">Est. Cost</th>
                          <th className="py-1 pr-2 font-medium">Target Start</th>
                          <th className="py-1 pr-2 font-medium">Status</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {draftDetail.futurePhases.map((p) => (
                          <tr key={p.id}>
                            <td className="py-1 pr-2">
                              <input
                                value={p.name}
                                onChange={(e) => updatePhase(p.id, { name: e.target.value })}
                                className={cellInputCls}
                              />
                            </td>
                            <td className="py-1 pr-2">
                              <input
                                value={p.use}
                                onChange={(e) => updatePhase(p.id, { use: e.target.value })}
                                placeholder="e.g., Rental, Retail"
                                className={cellInputCls}
                              />
                            </td>
                            <td className="py-1 pr-2">
                              <input
                                type="number"
                                min={0}
                                value={p.gfaSqFt ?? ""}
                                onChange={(e) =>
                                  updatePhase(p.id, { gfaSqFt: parseOptionalNumber(e.target.value) })
                                }
                                className={`${cellInputCls} font-mono`}
                              />
                            </td>
                            <td className="py-1 pr-2">
                              <input
                                type="number"
                                min={0}
                                value={p.units ?? ""}
                                onChange={(e) =>
                                  updatePhase(p.id, { units: parseOptionalNumber(e.target.value) })
                                }
                                className={`${cellInputCls} font-mono`}
                              />
                            </td>
                            <td className="py-1 pr-2">
                              <input
                                type="number"
                                min={0}
                                value={p.estimatedCost ?? ""}
                                onChange={(e) =>
                                  updatePhase(p.id, {
                                    estimatedCost: parseOptionalNumber(e.target.value),
                                  })
                                }
                                className={`${cellInputCls} font-mono`}
                              />
                            </td>
                            <td className="py-1 pr-2">
                              <input
                                type="month"
                                value={p.targetStart}
                                onChange={(e) => updatePhase(p.id, { targetStart: e.target.value })}
                                className={cellInputCls}
                              />
                            </td>
                            <td className="py-1 pr-2">
                              <select
                                value={p.status}
                                onChange={(e) => updatePhase(p.id, { status: e.target.value })}
                                className={cellInputCls}
                              >
                                {PHASE_STATUSES.map((s) => (
                                  <option key={s.value} value={s.value}>
                                    {s.label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1">
                              <button
                                type="button"
                                onClick={() => removePhase(p.id)}
                                className="p-1 text-ink-muted hover:text-[#a63a2b]"
                                aria-label="Remove future project"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 pt-3 border-t border-hairline">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={sectionLabelCls}>3. In-Place Leases (Rent Roll)</p>
                <div className="flex items-center gap-3">
                  {draftDetail.leases.length > 0 && (
                    <button
                      type="button"
                      onClick={applyRentRollToIncome}
                      className="text-[11px] font-semibold text-brass hover:underline"
                      title="Replaces Rental, Commercial and Parking income with rent roll totals and sets WALT"
                    >
                      Apply Rent Roll to Income &amp; WALT
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={addLease}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline"
                  >
                    <Plus className="w-3 h-3" /> Add Lease
                  </button>
                </div>
              </div>
              {draftDetail.leases.length === 0 ? (
                <p className="text-[11px] text-ink-muted">
                  No leases entered. Add each commercial tenant, or group residential suites and
                  parking into one row each (leave expiry blank for month-to-month).
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[880px]">
                    <thead>
                      <tr className="text-[10px] font-mono uppercase text-ink-muted text-left">
                        <th className="py-1 pr-2 font-medium">Tenant</th>
                        <th className="py-1 pr-2 font-medium">Suite / Unit</th>
                        <th className="py-1 pr-2 font-medium">Type</th>
                        <th className="py-1 pr-2 font-medium">Area (SF)</th>
                        <th className="py-1 pr-2 font-medium">Annual Rent</th>
                        <th className="py-1 pr-2 font-medium">Start</th>
                        <th className="py-1 pr-2 font-medium">Expiry</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {draftDetail.leases.map((l) => (
                        <tr key={l.id}>
                          <td className="py-1 pr-2">
                            <input
                              value={l.tenant}
                              onChange={(e) => updateLease(l.id, { tenant: e.target.value })}
                              className={cellInputCls}
                            />
                          </td>
                          <td className="py-1 pr-2">
                            <input
                              value={l.suite}
                              onChange={(e) => updateLease(l.id, { suite: e.target.value })}
                              className={cellInputCls}
                            />
                          </td>
                          <td className="py-1 pr-2">
                            <select
                              value={l.leaseType}
                              onChange={(e) =>
                                updateLease(l.id, { leaseType: e.target.value as LeaseType })
                              }
                              className={cellInputCls}
                            >
                              {LEASE_TYPES.map((t) => (
                                <option key={t.value} value={t.value}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-1 pr-2">
                            <input
                              type="number"
                              min={0}
                              value={l.areaSqFt ?? ""}
                              onChange={(e) =>
                                updateLease(l.id, { areaSqFt: parseOptionalNumber(e.target.value) })
                              }
                              className={`${cellInputCls} font-mono`}
                            />
                          </td>
                          <td className="py-1 pr-2">
                            <input
                              type="number"
                              min={0}
                              value={l.annualRent ?? ""}
                              onChange={(e) =>
                                updateLease(l.id, {
                                  annualRent: parseOptionalNumber(e.target.value),
                                })
                              }
                              className={`${cellInputCls} font-mono`}
                            />
                          </td>
                          <td className="py-1 pr-2">
                            <input
                              type="date"
                              value={l.startDate}
                              onChange={(e) => updateLease(l.id, { startDate: e.target.value })}
                              className={cellInputCls}
                            />
                          </td>
                          <td className="py-1 pr-2">
                            <input
                              type="date"
                              value={l.expiryDate}
                              onChange={(e) => updateLease(l.id, { expiryDate: e.target.value })}
                              className={cellInputCls}
                            />
                          </td>
                          <td className="py-1">
                            <button
                              type="button"
                              onClick={() => removeLease(l.id)}
                              className="p-1 text-ink-muted hover:text-[#a63a2b]"
                              aria-label="Remove lease"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-[10px] font-mono text-ink-muted pt-1.5">
                    {draftLeaseSummary.leaseCount} leases ·{" "}
                    {formatCurrency(draftLeaseSummary.totalAnnualRent, "CAD", false)} in-place rent
                    {draftLeaseSummary.waltYears !== null
                      ? ` · ${draftLeaseSummary.waltYears.toFixed(1)} yr WALT`
                      : ""}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Section 4: Building / site specs */}
          <div className="space-y-2.5 pt-3 border-t border-hairline">
            <p className={sectionLabelCls}>
              4. {draftMode === "DEVELOPMENT" ? "Site & Proposed Building" : "Building"} Specs
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <MoneyField
                label={draftMode === "DEVELOPMENT" ? "Proposed GFA (SF)" : "Building GFA (SF)"}
                value={squareFeet}
                onChange={setSquareFeet}
                step="1"
              />
              <DetailNumField
                label="Net Leasable Area (SF)"
                value={draftDetail.netLeasableAreaSqFt}
                onChange={(v) => setDraftDetail((d) => ({ ...d, netLeasableAreaSqFt: v }))}
                step="1"
              />
              <MoneyField label="Lot Area (SF)" value={lotAreaSqFt} onChange={setLotAreaSqFt} step="1" />
              <MoneyField label="Storeys" value={storeys} onChange={setStoreys} step="1" />
              <MoneyField
                label={draftMode === "DEVELOPMENT" ? "Proposed Units" : "Units"}
                value={units}
                onChange={setUnits}
                step="1"
              />
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">
                  {draftMode === "DEVELOPMENT" ? "Current Zoning" : "Zoning Code"}
                </label>
                <input
                  type="text"
                  value={zoningCode}
                  onChange={(e) => setZoningCode(e.target.value)}
                  className={inputCls}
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

      {/* SOURCES & USES — SIDE BY SIDE */}
      <section className="arch-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5" />
              Sources &amp; Uses of Funds
            </p>
            <h3 className="text-base font-semibold text-ink mt-0.5">
              {stats.capitalStackLabel} vs.{" "}
              {isDev ? "Development Budget" : "Acquisition & CapEx Budget"}
            </h3>
          </div>
          <span
            className={`text-[11px] font-mono px-2 py-0.5 rounded font-semibold ${
              Math.abs(sourcesMinusUses) < 1
                ? "bg-pine-soft text-pine"
                : sourcesMinusUses < 0
                  ? "bg-[#fbeae7] text-[#a63a2b]"
                  : "bg-brass-soft text-brass"
            }`}
          >
            {Math.abs(sourcesMinusUses) < 1
              ? "Balanced"
              : sourcesMinusUses < 0
                ? `Funding Gap ${formatCurrency(-sourcesMinusUses, "CAD", true)}`
                : `Excess Sources ${formatCurrency(sourcesMinusUses, "CAD", true)}`}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-0 lg:divide-x divide-hairline">
          {/* Sources */}
          <div className="lg:pr-5 flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted font-semibold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-pine" /> Sources
              </p>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${
                  stats.isProjectedStack ? "bg-brass-soft text-brass" : "bg-pine-soft text-pine"
                }`}
              >
                {stats.isProjectedStack ? "Pre-Close Estimate" : "Closed Financing"}
              </span>
            </div>
            {stats.capitalStackLayers.length > 0 && (
              <div className="h-3 w-full rounded-full overflow-hidden flex bg-subtle mb-2">
                {stats.capitalStackLayers.map((layer) => (
                  <div
                    key={layer.key}
                    style={{ width: `${Math.max(layer.pctOfTotal, 3)}%` }}
                    className={`${layer.colorClass} h-full border-r border-white/40 last:border-r-0`}
                    title={`${layer.label}: ${formatCurrency(layer.amount, "CAD", true)} (${layer.pctOfTotal}%)`}
                  />
                ))}
              </div>
            )}
            <table className="w-full text-xs flex-1">
              <thead>
                <tr className="border-b border-hairline text-[10px] font-mono uppercase text-ink-muted">
                  <th className="text-left py-2 font-medium">Source</th>
                  <th className="text-right py-2 font-medium">Amount (CAD)</th>
                  <th className="text-right py-2 font-medium w-16">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {stats.capitalStackLayers.length === 0 && (
                  <tr>
                    <td colSpan={3} className="py-3 text-ink-muted">
                      No sources entered.
                    </td>
                  </tr>
                )}
                {stats.capitalStackLayers.map((layer) => (
                  <tr key={layer.key}>
                    <td className="py-2.5">
                      <span className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${layer.colorClass}`} />
                        <span className="font-medium text-ink">{layer.label}</span>
                        {layer.detail && (
                          <span className="text-[10px] font-mono text-pine bg-pine-soft px-1.5 py-0.5 rounded">
                            {layer.detail}
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-ink">
                      {formatCurrency(layer.amount, "CAD", false)}
                    </td>
                    <td className="py-2.5 text-right font-mono text-ink-muted">
                      {layer.pctOfTotal.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-hairline bg-canvas/60 font-semibold">
                  <td className="py-2.5 pl-2 text-ink">Total Sources</td>
                  <td className="py-2.5 text-right font-mono text-ink">
                    {formatCurrency(stats.totalSources, "CAD", false)}
                  </td>
                  <td className="py-2.5 text-right font-mono text-pine">100%</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Uses */}
          <div className="lg:pl-5 flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted font-semibold flex items-center gap-1.5">
                <Hammer className="w-3.5 h-3.5 text-brass" /> Uses
              </p>
              {stats.hardCostPerSqFt && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-brass-soft text-brass font-semibold">
                  {isDev ? "Hard" : "CapEx"}: CA${stats.hardCostPerSqFt.toLocaleString("en-CA")}/SF
                  {stats.contingencyPctOfHard ? ` · ${stats.contingencyPctOfHard}% Cont.` : ""}
                </span>
              )}
            </div>
            {usesLines.length > 0 && (
              <div className="h-3 w-full rounded-full overflow-hidden flex bg-subtle mb-2">
                {usesLines.map((line) => (
                  <div
                    key={line.key}
                    style={{ width: `${Math.max((line.amount / (totalUses || 1)) * 100, 3)}%` }}
                    className={`${line.colorClass} h-full border-r border-white/40 last:border-r-0`}
                    title={`${line.label}: ${formatCurrency(line.amount, "CAD", true)}`}
                  />
                ))}
              </div>
            )}
            <table className="w-full text-xs flex-1">
              <thead>
                <tr className="border-b border-hairline text-[10px] font-mono uppercase text-ink-muted">
                  <th className="text-left py-2 font-medium">Use</th>
                  <th className="text-right py-2 font-medium">Amount (CAD)</th>
                  <th className="text-right py-2 font-medium">Per SF</th>
                  <th className="text-right py-2 font-medium w-16">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {usesLines.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-3 text-ink-muted">
                      No uses entered.{" "}
                      <button
                        type="button"
                        onClick={startEditing}
                        className="font-semibold text-pine hover:underline"
                      >
                        + Add budget
                      </button>
                    </td>
                  </tr>
                )}
                {usesLines.map((line) => (
                  <tr key={line.key}>
                    <td className="py-2.5">
                      <span className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${line.colorClass}`} />
                        <span className="font-medium text-ink">{line.label}</span>
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-ink">
                      {formatCurrency(line.amount, "CAD", false)}
                    </td>
                    <td className="py-2.5 text-right font-mono text-ink-secondary">
                      {viewSquareFeet > 0
                        ? `CA$${Math.round(line.amount / viewSquareFeet).toLocaleString("en-CA")}`
                        : "—"}
                    </td>
                    <td className="py-2.5 text-right font-mono text-ink-muted">
                      {pct(line.amount, totalUses)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-hairline bg-canvas/60 font-semibold">
                  <td className="py-2.5 pl-2 text-ink">Total Uses</td>
                  <td className="py-2.5 text-right font-mono text-ink">
                    {formatCurrency(totalUses, "CAD", false)}
                  </td>
                  <td className="py-2.5 text-right font-mono text-pine">
                    {stats.costPerSqFt ? `CA$${stats.costPerSqFt.toLocaleString("en-CA")}` : "—"}
                  </td>
                  <td className="py-2.5 text-right font-mono text-pine">100%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-1">
          <div className="p-2.5 rounded-lg bg-canvas border border-hairline">
            <span className="text-[10px] font-mono uppercase text-ink-muted block">
              {isDev ? "Loan-to-Cost" : "Debt / Total Cost"}
            </span>
            <span className="font-mono font-semibold text-ink">
              {stats.debtPctOfCost.toFixed(1)}%
            </span>
          </div>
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
          <div className="p-2.5 rounded-lg bg-canvas border border-hairline">
            <span className="text-[10px] font-mono uppercase text-ink-muted block">
              Sources − Uses
            </span>
            <span
              className={`font-mono font-semibold ${
                sourcesMinusUses < -1 ? "text-[#a63a2b]" : "text-ink"
              }`}
            >
              {sourcesMinusUses >= 0 ? "" : "-"}
              {formatCurrency(Math.abs(sourcesMinusUses), "CAD", true)}
            </span>
          </div>
        </div>
      </section>

      {/* OPERATING PRO-FORMA: INCOME BY CATEGORY + EXPENSES BY MAJOR ITEM */}
      <section className="arch-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              {isDev ? "Projected Stabilized Operating Pro-Forma" : "Operating Statement"} (Annual)
            </p>
            <h3 className="text-base font-semibold text-ink mt-0.5">
              Income, Operating Expenses &amp; NOI
            </h3>
          </div>
          {stats.expenseRatioPct !== null && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-subtle text-ink-secondary">
              OpEx Ratio: {stats.expenseRatioPct.toFixed(1)}% of EGI
            </span>
          )}
        </div>

        {!stats.projectedGrossIncome && !stats.projectedOperatingExpenses && !stats.projectedNoi ? (
          <div className="p-5 rounded-lg bg-canvas border border-dashed border-hairline text-center space-y-2">
            <p className="text-xs text-ink-secondary">
              No income or operating expense figures entered yet.
            </p>
            <button
              type="button"
              onClick={startEditing}
              className="text-xs font-semibold text-pine hover:underline"
            >
              + Add Income &amp; Expenses by Category
            </button>
          </div>
        ) : (
          <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-0 lg:divide-x divide-hairline">
            {/* Income */}
            <div className="lg:pr-5">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-hairline text-[10px] font-mono uppercase text-ink-muted">
                    <th className="text-left py-2 font-medium">Income</th>
                    <th className="text-right py-2 font-medium">Annual (CAD)</th>
                    <th className="text-right py-2 font-medium w-16">% PGI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {stats.incomeIsItemized ? (
                    stats.incomeLines.map((l) => (
                      <tr key={l.key}>
                        <td className="py-2 text-ink">{l.label}</td>
                        <td className="py-2 text-right font-mono text-ink">
                          {formatCurrency(l.amount, "CAD", false)}
                        </td>
                        <td className="py-2 text-right font-mono text-ink-muted">
                          {pct(l.amount, stats.projectedGrossIncome)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-2 text-ink">
                        Gross Income{" "}
                        <span className="text-[10px] text-ink-muted">(not itemized)</span>
                      </td>
                      <td className="py-2 text-right font-mono text-ink">
                        {formatCurrency(stats.projectedGrossIncome, "CAD", false)}
                      </td>
                      <td className="py-2 text-right font-mono text-ink-muted">—</td>
                    </tr>
                  )}
                  <tr className="font-semibold">
                    <td className="py-2 text-ink">Potential Gross Income (PGI)</td>
                    <td className="py-2 text-right font-mono text-ink">
                      {formatCurrency(stats.projectedGrossIncome, "CAD", false)}
                    </td>
                    <td className="py-2 text-right font-mono text-ink-muted">100%</td>
                  </tr>
                  {stats.vacancyLoss !== null && (
                    <tr className="text-ink-secondary">
                      <td className="py-2">
                        Less: Vacancy &amp; Credit Loss ({stats.vacancyRatePct.toFixed(1)}%)
                      </td>
                      <td className="py-2 text-right font-mono text-[#a63a2b]">
                        -{formatCurrency(stats.vacancyLoss, "CAD", false)}
                      </td>
                      <td />
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-hairline bg-canvas/60 font-semibold">
                    <td className="py-2.5 pl-2 text-ink">Effective Gross Income (EGI)</td>
                    <td className="py-2.5 text-right font-mono text-ink">
                      {formatCurrency(stats.effectiveGrossIncome, "CAD", false)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Expenses */}
            <div className="lg:pl-5">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-hairline text-[10px] font-mono uppercase text-ink-muted">
                    <th className="text-left py-2 font-medium">Operating Expenses</th>
                    <th className="text-right py-2 font-medium">Annual (CAD)</th>
                    <th className="text-right py-2 font-medium">
                      {viewUnits && viewUnits > 0 ? "Per Unit" : "Per SF"}
                    </th>
                    <th className="text-right py-2 font-medium w-16">% EGI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {stats.expensesAreItemized ? (
                    stats.expenseLines.map((l) => (
                      <tr key={l.key}>
                        <td className="py-2 text-ink">{l.label}</td>
                        <td className="py-2 text-right font-mono text-ink">
                          {formatCurrency(l.amount, "CAD", false)}
                        </td>
                        <td className="py-2 text-right font-mono text-ink-secondary">
                          {perBasis(l.amount)}
                        </td>
                        <td className="py-2 text-right font-mono text-ink-muted">
                          {pct(l.amount, stats.effectiveGrossIncome)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-2 text-ink">
                        Operating Expenses{" "}
                        <span className="text-[10px] text-ink-muted">(not itemized)</span>
                      </td>
                      <td className="py-2 text-right font-mono text-ink">
                        {formatCurrency(stats.projectedOperatingExpenses, "CAD", false)}
                      </td>
                      <td className="py-2 text-right font-mono text-ink-secondary">
                        {stats.projectedOperatingExpenses
                          ? perBasis(stats.projectedOperatingExpenses)
                          : "—"}
                      </td>
                      <td className="py-2 text-right font-mono text-ink-muted">
                        {stats.projectedOperatingExpenses
                          ? pct(stats.projectedOperatingExpenses, stats.effectiveGrossIncome)
                          : "—"}
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-hairline bg-canvas/60 font-semibold">
                    <td className="py-2.5 pl-2 text-ink">Total Operating Expenses</td>
                    <td className="py-2.5 text-right font-mono text-[#a63a2b]">
                      {stats.projectedOperatingExpenses
                        ? `-${formatCurrency(stats.projectedOperatingExpenses, "CAD", false)}`
                        : "—"}
                    </td>
                    <td className="py-2.5 text-right font-mono text-ink-secondary">
                      {stats.opExPerUnit
                        ? `CA$${stats.opExPerUnit.toLocaleString("en-CA")}`
                        : stats.opExPerSqFt
                          ? `CA$${stats.opExPerSqFt.toFixed(2)}`
                          : "—"}
                    </td>
                    <td className="py-2.5 text-right font-mono text-ink-muted">
                      {stats.expenseRatioPct !== null ? `${stats.expenseRatioPct.toFixed(1)}%` : "—"}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* NOI reconciliation: EGI less OpEx, inside the statement */}
          <table className="w-full text-xs border-t-2 border-ink/80">
            <thead>
              <tr className="text-[10px] font-mono uppercase text-ink-muted">
                <th className="text-left pt-3 pb-1.5 font-medium">Net Operating Income</th>
                <th className="text-right pt-3 pb-1.5 font-medium">Annual (CAD)</th>
                <th className="text-right pt-3 pb-1.5 font-medium w-28">
                  {viewUnits && viewUnits > 0 ? "Per Unit" : "Per SF"}
                </th>
                <th className="text-right pt-3 pb-1.5 font-medium w-20">% EGI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              <tr>
                <td className="py-2 text-ink">Effective Gross Income (EGI)</td>
                <td className="py-2 text-right font-mono text-ink">
                  {formatCurrency(stats.effectiveGrossIncome, "CAD", false)}
                </td>
                <td className="py-2 text-right font-mono text-ink-secondary">
                  {stats.effectiveGrossIncome ? perBasis(stats.effectiveGrossIncome) : "—"}
                </td>
                <td className="py-2 text-right font-mono text-ink-muted">
                  {stats.effectiveGrossIncome ? "100%" : "—"}
                </td>
              </tr>
              <tr className="text-ink-secondary">
                <td className="py-2">Less: Total Operating Expenses</td>
                <td className="py-2 text-right font-mono text-[#a63a2b]">
                  {stats.projectedOperatingExpenses
                    ? `-${formatCurrency(stats.projectedOperatingExpenses, "CAD", false)}`
                    : "—"}
                </td>
                <td className="py-2 text-right font-mono">
                  {stats.projectedOperatingExpenses
                    ? `-${perBasis(stats.projectedOperatingExpenses)}`
                    : "—"}
                </td>
                <td className="py-2 text-right font-mono text-ink-muted">
                  {stats.expenseRatioPct !== null ? `${stats.expenseRatioPct.toFixed(1)}%` : "—"}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-double border-pine bg-pine-soft/70">
                <td className="py-3 pl-3">
                  <span className="block text-sm font-bold text-pine">
                    {isDev ? "Projected Stabilized NOI" : "Net Operating Income (NOI)"}
                  </span>
                  <span className="block text-[10px] font-mono text-ink-secondary mt-0.5">
                    {[
                      stats.yieldOnCostPct ? `${stats.yieldOnCostPct.toFixed(2)}% Yield on Cost` : null,
                      stats.dscr ? `${stats.dscr.toFixed(2)}x DSCR` : null,
                      stats.debtYieldPct ? `${stats.debtYieldPct.toFixed(1)}% Debt Yield` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </td>
                <td className="py-3 text-right font-mono text-base font-bold text-pine tabular-nums">
                  {stats.projectedNoi ? formatCurrency(stats.projectedNoi, "CAD", false) : "—"}
                </td>
                <td className="py-3 text-right font-mono font-semibold text-pine">
                  {stats.projectedNoi ? perBasis(stats.projectedNoi) : "—"}
                </td>
                <td className="py-3 pr-3 text-right font-mono font-semibold text-pine">
                  {stats.projectedNoi && stats.effectiveGrossIncome
                    ? pct(stats.projectedNoi, stats.effectiveGrossIncome)
                    : "—"}
                </td>
              </tr>
            </tfoot>
          </table>
          </>
        )}

        {/* Valuation strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-2.5 rounded-lg bg-canvas border border-hairline">
            <span className="text-[10px] font-mono uppercase text-ink-muted block">
              {isDev ? "Current NOI" : "In-Place NOI"}
            </span>
            <span className="font-mono font-semibold text-ink">
              {stats.inPlaceNoi
                ? formatCurrency(stats.inPlaceNoi, "CAD", true)
                : isDev
                  ? "N/A (Pre-Development)"
                  : "—"}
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
          <div className="p-2.5 rounded-lg bg-canvas border border-hairline">
            <span className="text-[10px] font-mono uppercase text-ink-muted block">
              {isDev ? "Development Profit" : "Projected Value Gain"}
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

      {/* TYPE-SPECIFIC SECTION + PHYSICAL PROFILE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {isDev ? (
          <section className="lg:col-span-8 arch-card rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-brass font-semibold flex items-center gap-1.5">
                  <MapIcon className="w-3.5 h-3.5" />
                  Development Statistics
                </p>
                <h3 className="text-base font-semibold text-ink mt-0.5">
                  Development Program, Entitlements &amp; Future Projects
                </h3>
              </div>
              {viewDetail.development.entitlementStatus && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-brass-soft text-brass font-semibold">
                  {labelFor(ENTITLEMENT_STATUSES, viewDetail.development.entitlementStatus)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {[
                {
                  label: "Proposed GFA",
                  value: devSummary.totalProposedGfa
                    ? `${devSummary.totalProposedGfa.toLocaleString("en-CA")} SF`
                    : "—",
                  sub:
                    viewDetail.development.residentialGfaSqFt ||
                    viewDetail.development.commercialGfaSqFt
                      ? `${(viewDetail.development.residentialGfaSqFt ?? 0).toLocaleString("en-CA")} res · ${(viewDetail.development.commercialGfaSqFt ?? 0).toLocaleString("en-CA")} comm`
                      : undefined,
                },
                {
                  label: "Proposed vs Permitted FSR",
                  value: `${devSummary.proposedFsr !== null ? devSummary.proposedFsr.toFixed(2) : "—"} / ${
                    devSummary.permittedFsr !== null ? devSummary.permittedFsr.toFixed(2) : "—"
                  }`,
                  sub:
                    devSummary.maxBuildableGfa !== null
                      ? `Max buildable ${devSummary.maxBuildableGfa.toLocaleString("en-CA")} SF`
                      : undefined,
                },
                {
                  label: "Units / Parking",
                  value: `${viewUnits ?? "—"} units`,
                  sub:
                    viewDetail.development.parkingStalls !== null
                      ? `${viewDetail.development.parkingStalls} stalls`
                      : undefined,
                },
                {
                  label: "Land Basis",
                  value: devSummary.landCostPerBuildableSf
                    ? `CA$${devSummary.landCostPerBuildableSf.toLocaleString("en-CA")}/bSF`
                    : "—",
                  sub: devSummary.landCostPerUnit
                    ? `CA$${devSummary.landCostPerUnit.toLocaleString("en-CA")}/door`
                    : undefined,
                },
              ].map((k) => (
                <div key={k.label} className="p-2.5 rounded-lg bg-canvas border border-hairline">
                  <span className="text-[10px] font-mono uppercase text-ink-muted block">
                    {k.label}
                  </span>
                  <span className="font-mono font-semibold text-ink">{k.value}</span>
                  {k.sub && (
                    <span className="block text-[10px] font-mono text-ink-muted">{k.sub}</span>
                  )}
                </div>
              ))}
            </div>

            {/* Zoning & schedule */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <dl className="divide-y divide-hairline">
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-ink-muted">Current Zoning</dt>
                  <dd className="font-mono font-semibold text-ink text-right">
                    {project.zoningCode || "—"}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-ink-muted">Proposed Zoning</dt>
                  <dd className="font-mono font-semibold text-ink text-right">
                    {viewDetail.development.proposedZoning || "—"}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-ink-muted">FSR Headroom</dt>
                  <dd className="font-mono font-semibold text-ink">
                    {devSummary.fsrHeadroom !== null
                      ? `${devSummary.fsrHeadroom >= 0 ? "+" : ""}${devSummary.fsrHeadroom.toFixed(2)}x`
                      : "—"}
                  </dd>
                </div>
              </dl>
              <dl className="divide-y divide-hairline">
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-ink-muted flex items-center gap-1">
                    <CalendarClock className="w-3 h-3" /> Construction Start
                  </dt>
                  <dd className="font-mono font-semibold text-ink">
                    {formatYearMonth(viewDetail.development.constructionStart)}
                    {viewDetail.development.constructionMonths
                      ? ` · ${viewDetail.development.constructionMonths} mo`
                      : ""}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-ink-muted">Substantial Completion</dt>
                  <dd className="font-mono font-semibold text-ink">
                    {formatYearMonth(devSummary.completionDate)}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-ink-muted">Stabilization</dt>
                  <dd className="font-mono font-semibold text-ink">
                    {formatYearMonth(devSummary.stabilizationDate)}
                    {viewDetail.development.leaseUpMonths
                      ? ` (${viewDetail.development.leaseUpMonths} mo lease-up)`
                      : ""}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Future projects */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
                  Future Projects / Phases
                </p>
                {devSummary.futurePhaseCount > 0 && (
                  <span className="text-[10px] font-mono text-ink-secondary">
                    Pipeline: {devSummary.futureGfa.toLocaleString("en-CA")} SF ·{" "}
                    {devSummary.futureUnits} units ·{" "}
                    {formatCurrency(devSummary.futureCost, "CAD", true)}
                  </span>
                )}
              </div>
              {viewDetail.futurePhases.length === 0 ? (
                <div className="p-4 rounded-lg bg-canvas border border-dashed border-hairline text-center">
                  <button
                    type="button"
                    onClick={startEditing}
                    className="text-xs font-semibold text-pine hover:underline"
                  >
                    + Add Future Projects for this Land
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-hairline text-[10px] font-mono uppercase text-ink-muted">
                        <th className="text-left py-2 font-medium">Project</th>
                        <th className="text-left py-2 pl-3 font-medium">Use</th>
                        <th className="text-right py-2 pl-3 font-medium">GFA (SF)</th>
                        <th className="text-right py-2 pl-3 font-medium">Units</th>
                        <th className="text-right py-2 pl-3 font-medium">Est. Cost</th>
                        <th className="text-right py-2 pl-3 font-medium">Start</th>
                        <th className="text-right py-2 pl-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {viewDetail.futurePhases.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2 font-medium text-ink">{p.name || "—"}</td>
                          <td className="py-2 pl-3 text-ink-secondary">{p.use || "—"}</td>
                          <td className="py-2 pl-3 text-right font-mono">
                            {p.gfaSqFt ? p.gfaSqFt.toLocaleString("en-CA") : "—"}
                          </td>
                          <td className="py-2 pl-3 text-right font-mono">{p.units ?? "—"}</td>
                          <td className="py-2 pl-3 text-right font-mono">
                            {p.estimatedCost ? formatCurrency(p.estimatedCost, "CAD", true) : "—"}
                          </td>
                          <td className="py-2 pl-3 text-right font-mono">
                            {formatYearMonth(p.targetStart)}
                          </td>
                          <td className="py-2 pl-3 text-right">
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-subtle text-ink-secondary">
                              {labelFor(PHASE_STATUSES, p.status)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="lg:col-span-8 arch-card rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  In-Place Leases
                </p>
                <h3 className="text-base font-semibold text-ink mt-0.5">
                  Rent Roll &amp; Lease Expiry Schedule
                </h3>
              </div>
              {leaseSummary.leaseCount > 0 && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-pine-soft text-pine font-semibold">
                  {leaseSummary.waltYears !== null
                    ? `WALT ${leaseSummary.waltYears.toFixed(1)} yrs`
                    : `${leaseSummary.leaseCount} leases`}
                  {leaseSummary.avgRentPerSqFt
                    ? ` · CA$${leaseSummary.avgRentPerSqFt.toFixed(2)}/SF avg`
                    : ""}
                </span>
              )}
            </div>

            {viewDetail.leases.length === 0 ? (
              <div className="p-5 rounded-lg bg-canvas border border-dashed border-hairline text-center space-y-2">
                <p className="text-xs text-ink-secondary">No in-place leases entered yet.</p>
                <button
                  type="button"
                  onClick={startEditing}
                  className="text-xs font-semibold text-pine hover:underline"
                >
                  + Add In-Place Leases
                </button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-hairline text-[10px] font-mono uppercase text-ink-muted">
                        <th className="text-left py-2 font-medium">Tenant</th>
                        <th className="text-left py-2 pl-3 font-medium">Suite</th>
                        <th className="text-left py-2 pl-3 font-medium">Type</th>
                        <th className="text-right py-2 pl-3 font-medium">Area (SF)</th>
                        <th className="text-right py-2 pl-3 font-medium">Annual Rent</th>
                        <th className="text-right py-2 pl-3 font-medium">$/SF</th>
                        <th className="text-right py-2 pl-3 font-medium">Expiry</th>
                        <th className="text-right py-2 pl-3 font-medium">Term Left</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {viewDetail.leases.map((l) => {
                        const rem = remainingTermYears(l.expiryDate);
                        return (
                          <tr key={l.id}>
                            <td className="py-2 font-medium text-ink">{l.tenant || "—"}</td>
                            <td className="py-2 pl-3 text-ink-secondary">{l.suite || "—"}</td>
                            <td className="py-2 pl-3 text-ink-secondary">
                              {labelFor(LEASE_TYPES, l.leaseType)}
                            </td>
                            <td className="py-2 pl-3 text-right font-mono">
                              {l.areaSqFt ? l.areaSqFt.toLocaleString("en-CA") : "—"}
                            </td>
                            <td className="py-2 pl-3 text-right font-mono font-semibold text-ink">
                              {l.annualRent ? formatCurrency(l.annualRent, "CAD", false) : "—"}
                            </td>
                            <td className="py-2 pl-3 text-right font-mono text-ink-secondary">
                              {l.areaSqFt && l.annualRent
                                ? `CA$${(l.annualRent / l.areaSqFt).toFixed(2)}`
                                : "—"}
                            </td>
                            <td className="py-2 pl-3 text-right font-mono">
                              {l.expiryDate || "MTM"}
                            </td>
                            <td
                              className={`py-2 text-right font-mono ${
                                rem !== null && rem < 1 ? "text-[#a63a2b]" : "text-ink-secondary"
                              }`}
                            >
                              {rem !== null ? `${rem.toFixed(1)} yrs` : "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-hairline bg-canvas/60 font-semibold">
                        <td className="py-2.5 pl-2 text-ink" colSpan={3}>
                          Total In-Place ({leaseSummary.leaseCount} leases)
                        </td>
                        <td className="py-2.5 text-right font-mono">
                          {leaseSummary.leasedAreaSqFt > 0
                            ? leaseSummary.leasedAreaSqFt.toLocaleString("en-CA")
                            : "—"}
                        </td>
                        <td className="py-2.5 text-right font-mono text-ink">
                          {formatCurrency(leaseSummary.totalAnnualRent, "CAD", false)}
                        </td>
                        <td className="py-2.5 text-right font-mono text-pine">
                          {leaseSummary.avgRentPerSqFt
                            ? `CA$${leaseSummary.avgRentPerSqFt.toFixed(2)}`
                            : "—"}
                        </td>
                        <td className="py-2.5 text-right font-mono text-pine" colSpan={2}>
                          {leaseSummary.waltYears !== null
                            ? `${leaseSummary.waltYears.toFixed(1)} yr WALT`
                            : ""}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] font-mono uppercase text-ink-muted mb-1.5">
                      Rent by Lease Type
                    </p>
                    <div className="space-y-1.5">
                      {leaseSummary.rentByType.map((r) => (
                        <div key={r.leaseType} className="text-xs">
                          <div className="flex justify-between">
                            <span className="text-ink">
                              {r.label}{" "}
                              <span className="text-ink-muted">({r.count})</span>
                            </span>
                            <span className="font-mono text-ink">
                              {formatCurrency(r.annualRent, "CAD", true)}{" "}
                              <span className="text-ink-muted">
                                {pct(r.annualRent, leaseSummary.totalAnnualRent)}
                              </span>
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-subtle overflow-hidden mt-0.5">
                            <div
                              className="h-full bg-pine"
                              style={{
                                width: `${
                                  leaseSummary.totalAnnualRent > 0
                                    ? (r.annualRent / leaseSummary.totalAnnualRent) * 100
                                    : 0
                                }%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase text-ink-muted mb-1.5">
                      Lease Expiry Schedule (Rent Rolling)
                    </p>
                    <table className="w-full text-xs">
                      <tbody className="divide-y divide-hairline">
                        {leaseSummary.expirySchedule.map((b) => (
                          <tr key={b.label}>
                            <td className="py-1.5 font-mono text-ink">{b.label}</td>
                            <td className="py-1.5 text-right font-mono text-ink-secondary">
                              {b.count > 0 ? `${b.count} lease${b.count > 1 ? "s" : ""}` : "—"}
                            </td>
                            <td className="py-1.5 text-right font-mono text-ink">
                              {b.annualRent > 0 ? formatCurrency(b.annualRent, "CAD", true) : "—"}
                            </td>
                            <td className="py-1.5 text-right font-mono text-ink-muted w-14">
                              {b.annualRent > 0 ? pct(b.annualRent, leaseSummary.totalAnnualRent) : ""}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* Physical Building & Site Statistics Card */}
        <section className="lg:col-span-4 arch-card rounded-xl p-5 space-y-3.5">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted font-semibold flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-pine" />
              Physical &amp; Site Profile
            </p>
            <h3 className="text-base font-semibold text-ink mt-0.5">
              {isDev ? "Site & Proposed Building" : "General Property Specs"}
            </h3>
          </div>

          <dl className="divide-y divide-hairline text-xs">
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-ink-muted">{isDev ? "Proposed GFA" : "Gross Floor Area (GFA)"}</dt>
              <dd className="font-mono font-semibold text-ink">
                {project.squareFeet.toLocaleString("en-CA")} SF
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-ink-muted">Net Leasable Area (NLA)</dt>
              <dd className="font-mono font-semibold text-ink">
                {viewDetail.netLeasableAreaSqFt
                  ? `${viewDetail.netLeasableAreaSqFt.toLocaleString("en-CA")} SF${
                      project.squareFeet > 0
                        ? ` (${Math.round((viewDetail.netLeasableAreaSqFt / project.squareFeet) * 100)}% eff.)`
                        : ""
                    }`
                  : "—"}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-ink-muted">Site / Lot Area</dt>
              <dd className="font-mono font-semibold text-ink">
                {project.lotAreaSqFt
                  ? `${project.lotAreaSqFt.toLocaleString("en-CA")} SF (${(
                      project.lotAreaSqFt / 43_560
                    ).toFixed(2)} ac)`
                  : "—"}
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
              <dd className="font-mono font-semibold text-ink text-right">
                {project.zoningCode || "—"}
              </dd>
            </div>
            {!isDev && (
              <div className="py-2 flex justify-between gap-2">
                <dt className="text-ink-muted">Occupancy / WALT</dt>
                <dd className="font-mono font-semibold text-ink">
                  {project.occupancyPct !== null && project.occupancyPct !== undefined
                    ? `${project.occupancyPct.toFixed(1)}%`
                    : "—"}
                  {project.waltYears ? ` · ${project.waltYears.toFixed(1)} yrs` : ""}
                </dd>
              </div>
            )}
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
