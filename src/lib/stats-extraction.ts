/**
 * Reads project statistics out of what related parties send in (lender term sheets,
 * architect drawings / area schedules, QS cost reports, appraisals, tax and insurance
 * bills, rent rolls) and turns them into field-level changes the owner can apply.
 */

import { parseProjectDocumentText } from "./document-parser";
import {
  parseStatisticsDetail,
  type ProjectStatisticsDetail,
} from "./project-statistics-detail";

export type StatFieldKind = "money" | "percent" | "area" | "count" | "years" | "text" | "ratio";

export interface StatFieldDef {
  key: string; // project column, or "detail.<path>" inside statisticsDetail
  label: string;
  group: "Debt & Capital" | "Areas & Building" | "Budget" | "Operations" | "Valuation";
  kind: StatFieldKind;
}

export const STAT_FIELDS: StatFieldDef[] = [
  { key: "seniorDebtAmount", label: "Senior Debt Amount", group: "Debt & Capital", kind: "money" },
  { key: "seniorDebtRate", label: "Senior Debt Interest Rate", group: "Debt & Capital", kind: "percent" },
  { key: "mezzanineDebtAmount", label: "Mezzanine / 2nd Mortgage", group: "Debt & Capital", kind: "money" },
  { key: "purchasePrice", label: "Purchase Price / Total Basis", group: "Debt & Capital", kind: "money" },
  { key: "squareFeet", label: "Gross Floor Area (GFA)", group: "Areas & Building", kind: "area" },
  { key: "detail.netLeasableAreaSqFt", label: "Net Leasable Area (NLA / GLA)", group: "Areas & Building", kind: "area" },
  { key: "detail.development.residentialGfaSqFt", label: "Residential GFA", group: "Areas & Building", kind: "area" },
  { key: "detail.development.commercialGfaSqFt", label: "Commercial / Retail GFA", group: "Areas & Building", kind: "area" },
  { key: "lotAreaSqFt", label: "Lot / Site Area", group: "Areas & Building", kind: "area" },
  { key: "storeys", label: "Storeys", group: "Areas & Building", kind: "count" },
  { key: "units", label: "Units", group: "Areas & Building", kind: "count" },
  { key: "detail.development.parkingStalls", label: "Parking Stalls", group: "Areas & Building", kind: "count" },
  { key: "detail.development.permittedFsr", label: "Permitted FSR / FSI", group: "Areas & Building", kind: "ratio" },
  { key: "zoningCode", label: "Zoning", group: "Areas & Building", kind: "text" },
  { key: "landAcquisitionCost", label: "Land / Acquisition Cost", group: "Budget", kind: "money" },
  { key: "hardCosts", label: "Hard Costs", group: "Budget", kind: "money" },
  { key: "softCosts", label: "Soft Costs", group: "Budget", kind: "money" },
  { key: "contingencyAmount", label: "Contingency", group: "Budget", kind: "money" },
  { key: "inPlaceNoi", label: "In-Place NOI", group: "Operations", kind: "money" },
  { key: "occupancyPct", label: "Occupancy", group: "Operations", kind: "percent" },
  { key: "waltYears", label: "WALT", group: "Operations", kind: "years" },
  { key: "detail.expenses.PROPERTY_TAX", label: "Property Taxes (annual)", group: "Operations", kind: "money" },
  { key: "detail.expenses.INSURANCE", label: "Insurance (annual)", group: "Operations", kind: "money" },
  { key: "detail.expenses.UTILITIES", label: "Utilities (annual)", group: "Operations", kind: "money" },
  { key: "exitCapRatePct", label: "Cap Rate", group: "Valuation", kind: "percent" },
];

export const STAT_FIELD_MAP: Record<string, StatFieldDef> = Object.fromEntries(
  STAT_FIELDS.map((f) => [f.key, f])
);

export type StatValue = number | string;
export type ExtractedValues = Record<string, StatValue>;

export interface StatChange {
  field: string;
  label: string;
  group: StatFieldDef["group"];
  kind: StatFieldKind;
  currentValue: StatValue | null;
  proposedValue: StatValue;
}

// ---------- number parsing ----------

const SQM_TO_SQFT = 10.7639;
const MONEY = String.raw`(?:CA|C|CAD|US)?\s*\$?\s*([\d][\d,]*(?:\.\d+)?)\s*(million|mm|m|k|thousand|billion|bn|b)?\b`;
const AREA = String.raw`([\d][\d,]*(?:\.\d+)?)\s*(sq\.?\s*ft\.?|sf|ft2|ft²|square\s+feet|sq\.?\s*m\.?|m2|m²|square\s+metres|square\s+meters|sm|acres?|ac|hectares?|ha)?`;
const SEP = String.raw`[^\n\d$]{0,40}?`; // label → value gap (": ", " of ", " (proposed) = ", ...)

function toNumber(raw: string): number | null {
  const n = Number(raw.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function moneyValue(num: string, scale?: string): number | null {
  const n = toNumber(num);
  if (n === null) return null;
  const s = (scale || "").toLowerCase();
  if (s === "million" || s === "mm" || s === "m") return Math.round(n * 1_000_000);
  if (s === "k" || s === "thousand") return Math.round(n * 1_000);
  if (s === "billion" || s === "bn" || s === "b") return Math.round(n * 1_000_000_000);
  return Math.round(n);
}

function areaValue(num: string, unit?: string): number | null {
  const n = toNumber(num);
  if (n === null) return null;
  const u = (unit || "").toLowerCase().replace(/\s+/g, "");
  if (/^(sq\.?m\.?|m2|m²|squaremetres|squaremeters|sm)$/.test(u)) return Math.round(n * SQM_TO_SQFT);
  if (/^(acres?|ac)$/.test(u)) return Math.round(n * 43_560);
  if (/^(hectares?|ha)$/.test(u)) return Math.round(n * 107_639);
  return Math.round(n);
}

function firstMatch(text: string, labels: string[], valuePattern: string): RegExpMatchArray | null {
  for (const label of labels) {
    const re = new RegExp(`(?:^|[^a-z])(?:${label})${SEP}${valuePattern}`, "im");
    const m = text.match(re);
    if (m) return m;
  }
  return null;
}

function money(text: string, labels: string[], min = 1_000): number | null {
  const m = firstMatch(text, labels, MONEY);
  if (!m) return null;
  const v = moneyValue(m[1], m[2]);
  return v !== null && v >= min ? v : null;
}

function area(text: string, labels: string[], min = 100): number | null {
  const m = firstMatch(text, labels, AREA);
  if (!m) return null;
  const v = areaValue(m[1], m[2]);
  return v !== null && v >= min ? v : null;
}

function percent(text: string, labels: string[], max = 100): number | null {
  const m = firstMatch(text, labels, String.raw`([\d]+(?:\.\d+)?)\s*%`);
  if (!m) return null;
  const v = toNumber(m[1]);
  return v !== null && v > 0 && v <= max ? Math.round(v * 100) / 100 : null;
}

function count(text: string, labels: string[], max = 100_000): number | null {
  const m = firstMatch(text, labels, String.raw`([\d][\d,]*)\b`);
  if (!m) return null;
  const v = toNumber(m[1]);
  return v !== null && v > 0 && v <= max ? Math.round(v) : null;
}

/** "148 units", "72 suites", "64 parking stalls" — number before the label. */
function countBefore(text: string, labels: string[], max = 100_000): number | null {
  for (const label of labels) {
    const re = new RegExp(String.raw`\b([\d][\d,]*)\s*(?:${label})\b`, "i");
    const m = text.match(re);
    if (m) {
      const v = toNumber(m[1]);
      if (v !== null && v > 0 && v <= max) return Math.round(v);
    }
  }
  return null;
}

/** Party / document context steers which figures we look for. */
export interface ExtractionContext {
  docType?: string | null;
  sourceCategory?: string | null;
}

function wants(ctx: ExtractionContext, group: "debt" | "areas" | "budget" | "ops" | "valuation"): boolean {
  const d = ctx.docType || "";
  const c = ctx.sourceCategory || "";
  const all = !d && !c;
  switch (group) {
    case "debt":
      return all || d === "COMMITMENT_LETTER" || ["LENDER", "MORTGAGE_BROKER", "EQUITY_RAISER"].includes(c);
    case "areas":
      return (
        all ||
        ["SITE_PLANS_SURVEY", "ZONING_ENTITLEMENTS", "ZONING_APPROVAL_NOTES", "APPRAISAL_REPORT", "RENT_ROLL_T12", "LEASES_ESTOPPELS", "QS_COSTING_REPORT", "CONSTRUCTION_BUDGET"].includes(d) ||
        ["ARCHITECT", "SURVEYOR", "PLANNER", "APPRAISER", "COST_CONSULTANT", "STRUCTURAL_ENGINEER", "CIVIL_ENGINEER", "PROPERTY_MANAGER", "COMMERCIAL_BROKER"].includes(c)
      );
    case "budget":
      return (
        all ||
        ["QS_COSTING_REPORT", "CONSTRUCTION_BUDGET", "CAPEX_ENGINEERING", "APS_CONTRACT"].includes(d) ||
        ["COST_CONSULTANT", "GENERAL_CONTRACTOR", "PROJECT_MANAGER", "ENGINEERING_PCA"].includes(c)
      );
    case "ops":
      return (
        all ||
        ["RENT_ROLL_T12", "LEASES_ESTOPPELS", "OPERATING_BILLS", "TAX_STRUCTURE", "INSURANCE_LOSS_RUNS", "APPRAISAL_REPORT"].includes(d) ||
        ["PROPERTY_MANAGER", "INSURANCE", "TAX_ADVISOR", "APPRAISER", "ENERGY_CONSULTANT"].includes(c)
      );
    case "valuation":
      return all || d === "APPRAISAL_REPORT" || ["APPRAISER", "COMMERCIAL_BROKER", "LENDER"].includes(c);
  }
}

/** Extracts statistics from free text (PDF text, TXT, uploader's summary notes). */
export function extractStatsFromText(text: string, ctx: ExtractionContext = {}): ExtractedValues {
  const t = text.replace(/\u00a0/g, " ");
  const out: ExtractedValues = {};
  const set = (k: string, v: StatValue | null) => {
    if (v !== null && v !== "" && out[k] === undefined) out[k] = v;
  };

  if (wants(ctx, "debt")) {
    set(
      "seniorDebtAmount",
      money(t, [
        "loan amount",
        "loan proceeds",
        "maximum loan(?: amount)?",
        "facility amount",
        "commitment amount",
        "principal amount",
        "first mortgage(?: loan)?(?: amount)?",
        "construction loan(?: amount)?",
        "senior (?:loan|debt|mortgage)(?: amount)?",
      ], 50_000)
    );
    set(
      "seniorDebtRate",
      percent(t, ["all-in (?:interest )?rate", "interest rate", "coupon(?: rate)?", "fixed rate", "contract rate"], 25)
    );
    set(
      "mezzanineDebtAmount",
      money(t, ["mezzanine(?: loan| debt| financing)?(?: amount)?", "second mortgage(?: amount)?", "2nd mortgage(?: amount)?", "vtb(?: mortgage)?(?: amount)?"], 50_000)
    );
    set("purchasePrice", money(t, ["purchase price", "acquisition price"], 50_000));
  }

  if (wants(ctx, "areas")) {
    set(
      "squareFeet",
      area(t, ["total gross floor area", "gross floor area", "total gfa", "gfa", "gross building area", "total building area", "building area"])
    );
    set(
      "detail.netLeasableAreaSqFt",
      area(t, [
        "net leasable area",
        "net rentable area",
        "gross leasable area",
        "rentable area",
        "leasable area",
        "total nla",
        "nla",
        "nra",
        "gla",
      ])
    );
    set("detail.development.residentialGfaSqFt", area(t, ["residential gfa", "residential gross floor area", "residential area"]));
    set(
      "detail.development.commercialGfaSqFt",
      area(t, ["non-residential gfa", "commercial gfa", "retail gfa", "commercial gross floor area", "commercial area", "retail area"])
    );
    set("lotAreaSqFt", area(t, ["lot area", "site area", "land area", "parcel area"]));
    set("storeys", count(t, ["storeys", "stories", "number of floors", "floors above grade", "building height \\(storeys\\)"], 150) ?? countBefore(t, ["storeys?", "stories", "storey"], 150));
    set(
      "units",
      count(t, ["total units", "dwelling units", "residential units", "number of units", "unit count", "suites", "units"], 20_000) ??
        countBefore(t, ["residential units", "dwelling units", "rental units", "units", "suites"], 20_000)
    );
    set(
      "detail.development.parkingStalls",
      count(t, ["parking (?:spaces|stalls)", "total parking", "parking supply", "vehicle parking"], 20_000) ??
        countBefore(t, ["parking (?:spaces|stalls)", "(?:underground )?stalls"], 20_000)
    );
    const fsr = firstMatch(t, ["permitted fsr", "permitted fsi", "maximum fsr", "maximum fsi", "max\\. density", "permitted density"], String.raw`([\d]+(?:\.\d+)?)`);
    if (fsr) {
      const v = toNumber(fsr[1]);
      if (v !== null && v > 0 && v <= 50) set("detail.development.permittedFsr", v);
    }
    const zoning = t.match(/(?:^|\n)\s*(?:zoning|zoning code|zone|zoning designation)\s*[:=]\s*([^\n]{2,80})/i);
    if (zoning?.[1]) set("zoningCode", zoning[1].trim());
  }

  if (wants(ctx, "budget")) {
    set("landAcquisitionCost", money(t, ["land (?:acquisition )?cost", "land value", "land purchase"], 10_000));
    set("hardCosts", money(t, ["total hard costs?", "hard costs?", "construction costs?(?: \\(hard\\))?", "total construction cost"], 10_000));
    set("softCosts", money(t, ["total soft costs?", "soft costs?"], 10_000));
    set("contingencyAmount", money(t, ["total contingency", "contingency(?: allowance| reserve)?"], 1_000));
  }

  if (wants(ctx, "ops")) {
    set("inPlaceNoi", money(t, ["in-place noi", "t12 noi", "net operating income", "noi"], 1_000));
    set("occupancyPct", percent(t, ["occupancy", "occupied", "leased"], 100));
    const walt = firstMatch(t, ["walt", "weighted average lease term"], String.raw`([\d]+(?:\.\d+)?)`);
    if (walt) {
      const v = toNumber(walt[1]);
      if (v !== null && v > 0 && v < 60) set("waltYears", v);
    }
    set(
      "detail.expenses.PROPERTY_TAX",
      money(t, ["total (?:property )?taxes", "total tax levy", "annual (?:property )?taxes", "property taxes", "realty taxes", "municipal taxes"], 500)
    );
    set("detail.expenses.INSURANCE", money(t, ["total (?:annual )?premium", "annual premium", "insurance premium"], 500));
    set("detail.expenses.UTILITIES", money(t, ["total utilities", "annual utilities", "utilities"], 500));
  }

  if (wants(ctx, "valuation")) {
    set("exitCapRatePct", percent(t, ["overall capitalization rate", "capitali[sz]ation rate", "cap rate", "oar"], 20));
  }

  return out;
}

/** Structured files (CSV rent rolls, JSON spec sheets) go through the existing parser. */
export function extractStatsFromStructured(fileName: string, text: string): ExtractedValues {
  const s = parseProjectDocumentText(fileName, text);
  const out: ExtractedValues = {};
  if (s.squareFeet) out.squareFeet = s.squareFeet;
  if (s.lotAreaSqFt) out.lotAreaSqFt = s.lotAreaSqFt;
  if (s.storeys) out.storeys = s.storeys;
  if (s.units) out.units = s.units;
  if (s.inPlaceNoi) out.inPlaceNoi = s.inPlaceNoi;
  if (s.occupancyPct !== undefined) out.occupancyPct = s.occupancyPct;
  if (s.waltYears !== undefined) out.waltYears = s.waltYears;
  if (s.purchasePrice) out.purchasePrice = s.purchasePrice;
  if (s.zoningCode) out.zoningCode = s.zoningCode;
  return out;
}

/** A lender bid / term sheet submitted on the platform. */
export function extractStatsFromTermSheet(bid: {
  loanAmount?: number | null;
  interestRate?: number | null;
}): ExtractedValues {
  const out: ExtractedValues = {};
  if (bid.loanAmount && bid.loanAmount > 0) out.seniorDebtAmount = Math.round(bid.loanAmount);
  if (bid.interestRate && bid.interestRate > 0) out.seniorDebtRate = bid.interestRate;
  return out;
}

// ---------- current values & diffs ----------

type ProjectLike = Record<string, unknown> & { statisticsDetail?: string | null };

export function readFieldValue(
  project: ProjectLike,
  detail: ProjectStatisticsDetail,
  key: string
): StatValue | null {
  if (key.startsWith("detail.")) {
    const path = key.slice(7).split(".");
    let cur: unknown = detail;
    for (const p of path) {
      if (cur && typeof cur === "object") cur = (cur as Record<string, unknown>)[p];
      else return null;
    }
    return typeof cur === "number" || typeof cur === "string" ? (cur as StatValue) : null;
  }
  if (key === "seniorDebtAmount") {
    const v = project.seniorDebtAmount ?? project.loanAmount;
    return typeof v === "number" ? v : null;
  }
  const v = project[key];
  return typeof v === "number" || typeof v === "string" ? (v as StatValue) : null;
}

function sameValue(a: StatValue | null, b: StatValue, kind: StatFieldKind): boolean {
  if (a === null || a === "") return false;
  if (kind === "text") return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  const x = Number(a);
  const y = Number(b);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  return Math.abs(x - y) <= Math.max(0.005, Math.abs(y) * 0.0005);
}

/** Only the figures that differ from what the project has now. */
export function diffAgainstProject(project: ProjectLike, extracted: ExtractedValues): StatChange[] {
  const detail = parseStatisticsDetail(project.statisticsDetail);
  const changes: StatChange[] = [];
  for (const def of STAT_FIELDS) {
    const proposed = extracted[def.key];
    if (proposed === undefined) continue;
    const current = readFieldValue(project, detail, def.key);
    if (sameValue(current, proposed, def.kind)) continue;
    changes.push({
      field: def.key,
      label: def.label,
      group: def.group,
      kind: def.kind,
      currentValue: current,
      proposedValue: proposed,
    });
  }
  return changes;
}

export function formatStatValue(v: StatValue | null | undefined, kind: StatFieldKind): string {
  if (v === null || v === undefined || v === "") return "—";
  if (kind === "text") return String(v);
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v);
  switch (kind) {
    case "money":
      return `CA$${Math.round(n).toLocaleString("en-CA")}`;
    case "percent":
      return `${n.toFixed(2)}%`;
    case "area":
      return `${Math.round(n).toLocaleString("en-CA")} SF`;
    case "years":
      return `${n.toFixed(1)} yrs`;
    case "ratio":
      return `${n.toFixed(2)}x`;
    default:
      return Math.round(n).toLocaleString("en-CA");
  }
}
