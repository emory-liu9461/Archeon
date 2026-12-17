/**
 * Itemized Project Statistics detail, stored as JSON on Project.statisticsDetail.
 *
 * The statistics profile depends on the type of project:
 *  - DEVELOPMENT (land / ground-up): development program, entitlements, timeline and
 *    future projects / phases on the site.
 *  - INCOME_PROPERTY (existing properties): in-place leases (rent roll).
 *
 * Both profiles share the itemized operating pro-forma: income by major category
 * (rental, parking, commercial, ...) and expenses by major item (property tax,
 * utilities, insurance, ...).
 */

export type StatisticsProfileMode = "DEVELOPMENT" | "INCOME_PROPERTY";

export const INCOME_CATEGORIES = [
  { key: "RESIDENTIAL_RENT", label: "Rental Income (Residential)" },
  { key: "COMMERCIAL_RENT", label: "Commercial / Retail Income" },
  { key: "PARKING", label: "Parking Income" },
  { key: "STORAGE", label: "Storage & Locker Income" },
  { key: "RECOVERIES", label: "Expense Recoveries (TMI / CAM)" },
  { key: "OTHER_INCOME", label: "Laundry, Ancillary & Other Income" },
] as const;

export const EXPENSE_CATEGORIES = [
  { key: "PROPERTY_TAX", label: "Property Taxes" },
  { key: "UTILITIES", label: "Utilities (Hydro, Gas, Water)" },
  { key: "INSURANCE", label: "Insurance" },
  { key: "REPAIRS_MAINTENANCE", label: "Repairs & Maintenance" },
  { key: "MANAGEMENT", label: "Property Management Fees" },
  { key: "PAYROLL", label: "On-Site Staff & Payroll" },
  { key: "ADMIN", label: "General & Administrative" },
  { key: "RESERVES", label: "Replacement Reserves" },
  { key: "OTHER_EXPENSE", label: "Other Operating Expenses" },
] as const;

export type IncomeCategoryKey = (typeof INCOME_CATEGORIES)[number]["key"];
export type ExpenseCategoryKey = (typeof EXPENSE_CATEGORIES)[number]["key"];

export const LEASE_TYPES = [
  { value: "RESIDENTIAL", label: "Residential" },
  { value: "COMMERCIAL", label: "Commercial / Retail" },
  { value: "OFFICE", label: "Office" },
  { value: "INDUSTRIAL", label: "Industrial" },
  { value: "PARKING", label: "Parking" },
  { value: "OTHER", label: "Other" },
] as const;
export type LeaseType = (typeof LEASE_TYPES)[number]["value"];

export const ENTITLEMENT_STATUSES = [
  { value: "PRE_APPLICATION", label: "Pre-Application / Concept" },
  { value: "AS_OF_RIGHT", label: "As-of-Right (No Rezoning)" },
  { value: "APPLICATION_SUBMITTED", label: "OPA / ZBA Submitted" },
  { value: "ZONING_APPROVED", label: "Zoning Approved" },
  { value: "SITE_PLAN_APPROVED", label: "Site Plan Approved" },
  { value: "PERMIT_ISSUED", label: "Building Permit Issued" },
  { value: "UNDER_CONSTRUCTION", label: "Under Construction" },
] as const;

export const PHASE_STATUSES = [
  { value: "CONCEPT", label: "Concept" },
  { value: "PLANNING", label: "Planning / Entitlements" },
  { value: "ENTITLED", label: "Entitled" },
  { value: "UNDER_CONSTRUCTION", label: "Under Construction" },
  { value: "COMPLETE", label: "Complete" },
] as const;

export interface InPlaceLease {
  id: string;
  tenant: string;
  suite: string;
  leaseType: LeaseType;
  areaSqFt: number | null;
  annualRent: number | null;
  startDate: string; // YYYY-MM-DD or ""
  expiryDate: string; // YYYY-MM-DD or ""
}

export interface DevelopmentPhase {
  id: string;
  name: string;
  use: string;
  gfaSqFt: number | null;
  units: number | null;
  estimatedCost: number | null;
  targetStart: string; // YYYY-MM or ""
  status: string;
}

export interface DevelopmentProgram {
  proposedZoning: string;
  entitlementStatus: string;
  permittedFsr: number | null;
  residentialGfaSqFt: number | null;
  commercialGfaSqFt: number | null;
  parkingStalls: number | null;
  constructionStart: string; // YYYY-MM or ""
  constructionMonths: number | null;
  leaseUpMonths: number | null;
}

export interface ProjectStatisticsDetail {
  profileMode: StatisticsProfileMode | null; // null = derived from project type
  netLeasableAreaSqFt: number | null; // NLA / GLA from architect drawings or BOMA measurement
  income: Partial<Record<IncomeCategoryKey, number>>;
  expenses: Partial<Record<ExpenseCategoryKey, number>>;
  leases: InPlaceLease[];
  development: DevelopmentProgram;
  futurePhases: DevelopmentPhase[];
}

export const EMPTY_DEVELOPMENT_PROGRAM: DevelopmentProgram = {
  proposedZoning: "",
  entitlementStatus: "",
  permittedFsr: null,
  residentialGfaSqFt: null,
  commercialGfaSqFt: null,
  parkingStalls: null,
  constructionStart: "",
  constructionMonths: null,
  leaseUpMonths: null,
};

export function emptyStatisticsDetail(): ProjectStatisticsDetail {
  return {
    profileMode: null,
    netLeasableAreaSqFt: null,
    income: {},
    expenses: {},
    leases: [],
    development: { ...EMPTY_DEVELOPMENT_PROGRAM },
    futurePhases: [],
  };
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function nonNeg(v: unknown): number | null {
  const n = num(v);
  return n !== null && n >= 0 ? n : null;
}

function str(v: unknown, max = 200): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function dateStr(v: unknown, pattern: RegExp): string {
  const s = str(v, 10);
  return pattern.test(s) ? s : "";
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const YM = /^\d{4}-\d{2}$/;

function newId(prefix: string, i: number): string {
  return `${prefix}_${Date.now().toString(36)}_${i}`;
}

/** Validates and normalizes untrusted input (API body or stored JSON) into a detail object. */
export function normalizeStatisticsDetail(raw: unknown): ProjectStatisticsDetail {
  const out = emptyStatisticsDetail();
  if (!raw || typeof raw !== "object") return out;
  const r = raw as Record<string, unknown>;

  if (r.profileMode === "DEVELOPMENT" || r.profileMode === "INCOME_PROPERTY") {
    out.profileMode = r.profileMode;
  }
  out.netLeasableAreaSqFt = nonNeg(r.netLeasableAreaSqFt);

  const income = (r.income ?? {}) as Record<string, unknown>;
  for (const c of INCOME_CATEGORIES) {
    const v = nonNeg(income[c.key]);
    if (v !== null) out.income[c.key] = v;
  }
  const expenses = (r.expenses ?? {}) as Record<string, unknown>;
  for (const c of EXPENSE_CATEGORIES) {
    const v = nonNeg(expenses[c.key]);
    if (v !== null) out.expenses[c.key] = v;
  }

  if (Array.isArray(r.leases)) {
    out.leases = r.leases.slice(0, 500).map((l, i) => {
      const x = (l ?? {}) as Record<string, unknown>;
      const leaseType = LEASE_TYPES.some((t) => t.value === x.leaseType)
        ? (x.leaseType as LeaseType)
        : "COMMERCIAL";
      return {
        id: str(x.id, 64) || newId("lease", i),
        tenant: str(x.tenant),
        suite: str(x.suite, 60),
        leaseType,
        areaSqFt: nonNeg(x.areaSqFt),
        annualRent: nonNeg(x.annualRent),
        startDate: dateStr(x.startDate, YMD),
        expiryDate: dateStr(x.expiryDate, YMD),
      };
    });
  }

  const d = (r.development ?? {}) as Record<string, unknown>;
  out.development = {
    proposedZoning: str(d.proposedZoning),
    entitlementStatus: ENTITLEMENT_STATUSES.some((s) => s.value === d.entitlementStatus)
      ? String(d.entitlementStatus)
      : "",
    permittedFsr: nonNeg(d.permittedFsr),
    residentialGfaSqFt: nonNeg(d.residentialGfaSqFt),
    commercialGfaSqFt: nonNeg(d.commercialGfaSqFt),
    parkingStalls: nonNeg(d.parkingStalls),
    constructionStart: dateStr(d.constructionStart, YM),
    constructionMonths: nonNeg(d.constructionMonths),
    leaseUpMonths: nonNeg(d.leaseUpMonths),
  };

  if (Array.isArray(r.futurePhases)) {
    out.futurePhases = r.futurePhases.slice(0, 100).map((p, i) => {
      const x = (p ?? {}) as Record<string, unknown>;
      return {
        id: str(x.id, 64) || newId("phase", i),
        name: str(x.name),
        use: str(x.use),
        gfaSqFt: nonNeg(x.gfaSqFt),
        units: nonNeg(x.units),
        estimatedCost: nonNeg(x.estimatedCost),
        targetStart: dateStr(x.targetStart, YM),
        status: PHASE_STATUSES.some((s) => s.value === x.status) ? String(x.status) : "CONCEPT",
      };
    });
  }

  return out;
}

export function parseStatisticsDetail(json: string | null | undefined): ProjectStatisticsDetail {
  if (!json) return emptyStatisticsDetail();
  try {
    return normalizeStatisticsDetail(JSON.parse(json));
  } catch {
    return emptyStatisticsDetail();
  }
}

/** Land and ground-up projects get the development profile; everything else is an income property. */
export function deriveProfileMode(project: {
  dealType?: string | null;
  propertyCategory?: string | null;
}): StatisticsProfileMode {
  return project.propertyCategory === "LAND_FOR_DEVELOPMENT" ||
    project.dealType === "GROUND_UP_DEVELOPMENT"
    ? "DEVELOPMENT"
    : "INCOME_PROPERTY";
}

export function resolveProfileMode(
  detail: ProjectStatisticsDetail,
  project: { dealType?: string | null; propertyCategory?: string | null }
): StatisticsProfileMode {
  return detail.profileMode ?? deriveProfileMode(project);
}

export interface LineItem {
  key: string;
  label: string;
  amount: number;
}

export function itemizedIncome(detail: ProjectStatisticsDetail): LineItem[] {
  return INCOME_CATEGORIES.filter((c) => (detail.income[c.key] ?? 0) > 0).map((c) => ({
    key: c.key,
    label: c.label,
    amount: detail.income[c.key] ?? 0,
  }));
}

export function itemizedExpenses(detail: ProjectStatisticsDetail): LineItem[] {
  return EXPENSE_CATEGORIES.filter((c) => (detail.expenses[c.key] ?? 0) > 0).map((c) => ({
    key: c.key,
    label: c.label,
    amount: detail.expenses[c.key] ?? 0,
  }));
}

export function sumLines(lines: LineItem[]): number {
  return lines.reduce((s, l) => s + l.amount, 0);
}

// ---------- In-place leases (rent roll) ----------

export interface LeaseSummary {
  leaseCount: number;
  leasedAreaSqFt: number;
  totalAnnualRent: number;
  avgRentPerSqFt: number | null;
  waltYears: number | null; // weighted by annual rent
  rentByType: { leaseType: LeaseType; label: string; annualRent: number; count: number }[];
  expirySchedule: { label: string; annualRent: number; areaSqFt: number; count: number }[];
  /** Suggested income line items derived from the rent roll. */
  suggestedIncome: Partial<Record<IncomeCategoryKey, number>>;
}

function yearsBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / (365.25 * 24 * 3600 * 1000);
}

export function remainingTermYears(expiryDate: string, asOf: Date = new Date()): number | null {
  if (!YMD.test(expiryDate)) return null;
  const exp = new Date(`${expiryDate}T00:00:00`);
  if (Number.isNaN(exp.getTime())) return null;
  return Math.max(0, yearsBetween(asOf, exp));
}

export function summarizeLeases(leases: InPlaceLease[], asOf: Date = new Date()): LeaseSummary {
  const active = leases.filter((l) => (l.annualRent ?? 0) > 0 || (l.areaSqFt ?? 0) > 0);
  const totalAnnualRent = active.reduce((s, l) => s + (l.annualRent ?? 0), 0);
  const leasedAreaSqFt = active.reduce((s, l) => s + (l.areaSqFt ?? 0), 0);

  // $/SF only over leases that report both area and rent (excludes parking stalls etc. without area)
  const withArea = active.filter((l) => (l.areaSqFt ?? 0) > 0 && (l.annualRent ?? 0) > 0);
  const areaForPsf = withArea.reduce((s, l) => s + (l.areaSqFt ?? 0), 0);
  const rentForPsf = withArea.reduce((s, l) => s + (l.annualRent ?? 0), 0);
  const avgRentPerSqFt = areaForPsf > 0 ? Math.round((rentForPsf / areaForPsf) * 100) / 100 : null;

  let waltNum = 0;
  let waltDen = 0;
  for (const l of active) {
    const rem = remainingTermYears(l.expiryDate, asOf);
    const rent = l.annualRent ?? 0;
    if (rem !== null && rent > 0) {
      waltNum += rem * rent;
      waltDen += rent;
    }
  }
  const waltYears = waltDen > 0 ? Math.round((waltNum / waltDen) * 10) / 10 : null;

  const rentByType = LEASE_TYPES.map((t) => {
    const rows = active.filter((l) => l.leaseType === t.value);
    return {
      leaseType: t.value as LeaseType,
      label: t.label,
      annualRent: rows.reduce((s, l) => s + (l.annualRent ?? 0), 0),
      count: rows.length,
    };
  }).filter((r) => r.count > 0);

  // Expiry schedule: next 5 calendar years, then thereafter / month-to-month (no expiry)
  const thisYear = asOf.getFullYear();
  const buckets = [
    ...Array.from({ length: 5 }, (_, i) => ({ label: String(thisYear + i), year: thisYear + i })),
  ];
  const expirySchedule = buckets.map((b) => ({ label: b.label, annualRent: 0, areaSqFt: 0, count: 0 }));
  const later = { label: `${thisYear + 5}+`, annualRent: 0, areaSqFt: 0, count: 0 };
  const noExpiry = { label: "MTM / No Expiry", annualRent: 0, areaSqFt: 0, count: 0 };
  for (const l of active) {
    let target = noExpiry;
    if (YMD.test(l.expiryDate)) {
      const y = Number(l.expiryDate.slice(0, 4));
      const idx = Math.max(0, y - thisYear); // already-expired leases fall into this year
      target = idx < 5 ? expirySchedule[idx] : later;
    }
    target.annualRent += l.annualRent ?? 0;
    target.areaSqFt += l.areaSqFt ?? 0;
    target.count += 1;
  }
  if (later.count > 0) expirySchedule.push(later);
  if (noExpiry.count > 0) expirySchedule.push(noExpiry);

  const suggestedIncome: Partial<Record<IncomeCategoryKey, number>> = {};
  const add = (key: IncomeCategoryKey, v: number) => {
    if (v > 0) suggestedIncome[key] = (suggestedIncome[key] ?? 0) + v;
  };
  for (const r of rentByType) {
    if (r.leaseType === "RESIDENTIAL") add("RESIDENTIAL_RENT", r.annualRent);
    else if (r.leaseType === "PARKING") add("PARKING", r.annualRent);
    else if (r.leaseType === "OTHER") add("OTHER_INCOME", r.annualRent);
    else add("COMMERCIAL_RENT", r.annualRent);
  }

  return {
    leaseCount: active.length,
    leasedAreaSqFt,
    totalAnnualRent,
    avgRentPerSqFt,
    waltYears,
    rentByType,
    expirySchedule,
    suggestedIncome,
  };
}

// ---------- Development program & future projects ----------

export interface DevelopmentSummary {
  totalProposedGfa: number | null;
  proposedFsr: number | null;
  permittedFsr: number | null;
  fsrHeadroom: number | null; // permitted - proposed
  maxBuildableGfa: number | null; // permitted FSR x lot area
  landCostPerBuildableSf: number | null;
  landCostPerUnit: number | null;
  completionDate: string | null; // YYYY-MM
  stabilizationDate: string | null; // YYYY-MM
  futurePhaseCount: number;
  futureGfa: number;
  futureUnits: number;
  futureCost: number;
}

function addMonths(ym: string, months: number): string | null {
  if (!YM.test(ym)) return null;
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7)) - 1 + Math.round(months);
  const yy = y + Math.floor(m / 12);
  const mm = ((m % 12) + 12) % 12;
  return `${yy}-${String(mm + 1).padStart(2, "0")}`;
}

export function summarizeDevelopment(
  detail: ProjectStatisticsDetail,
  project: {
    squareFeet: number;
    lotAreaSqFt?: number | null;
    units?: number | null;
    landAcquisitionCost?: number | null;
    purchasePrice: number;
  }
): DevelopmentSummary {
  const d = detail.development;
  const split = (d.residentialGfaSqFt ?? 0) + (d.commercialGfaSqFt ?? 0);
  const totalProposedGfa = split > 0 ? split : project.squareFeet > 0 ? project.squareFeet : null;
  const lot = project.lotAreaSqFt && project.lotAreaSqFt > 0 ? project.lotAreaSqFt : null;
  const proposedFsr = totalProposedGfa && lot ? Math.round((totalProposedGfa / lot) * 100) / 100 : null;
  const permittedFsr = d.permittedFsr;
  const fsrHeadroom =
    permittedFsr !== null && proposedFsr !== null
      ? Math.round((permittedFsr - proposedFsr) * 100) / 100
      : null;
  const maxBuildableGfa = permittedFsr !== null && lot ? Math.round(permittedFsr * lot) : null;

  const land =
    project.landAcquisitionCost && project.landAcquisitionCost > 0
      ? project.landAcquisitionCost
      : project.purchasePrice;
  const buildable = maxBuildableGfa ?? totalProposedGfa;
  const landCostPerBuildableSf = land > 0 && buildable ? Math.round(land / buildable) : null;
  const landCostPerUnit =
    land > 0 && project.units && project.units > 0 ? Math.round(land / project.units) : null;

  const completionDate =
    d.constructionStart && d.constructionMonths !== null
      ? addMonths(d.constructionStart, d.constructionMonths)
      : null;
  const stabilizationDate =
    completionDate && d.leaseUpMonths !== null ? addMonths(completionDate, d.leaseUpMonths) : null;

  const phases = detail.futurePhases;
  return {
    totalProposedGfa,
    proposedFsr,
    permittedFsr,
    fsrHeadroom,
    maxBuildableGfa,
    landCostPerBuildableSf,
    landCostPerUnit,
    completionDate,
    stabilizationDate,
    futurePhaseCount: phases.length,
    futureGfa: phases.reduce((s, p) => s + (p.gfaSqFt ?? 0), 0),
    futureUnits: phases.reduce((s, p) => s + (p.units ?? 0), 0),
    futureCost: phases.reduce((s, p) => s + (p.estimatedCost ?? 0), 0),
  };
}

export function labelFor(
  list: readonly { value: string; label: string }[],
  value: string | null | undefined
): string {
  return list.find((x) => x.value === value)?.label ?? "—";
}

export function formatYearMonth(ym: string | null | undefined): string {
  if (!ym || !YM.test(ym)) return "—";
  const d = new Date(`${ym}-01T00:00:00`);
  return d.toLocaleDateString("en-CA", { year: "numeric", month: "short" });
}
