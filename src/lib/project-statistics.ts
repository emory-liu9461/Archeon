/**
 * Shared Canadian CRE Underwriting & General Project Statistics calculator.
 * Computes Capital Stack (Projected pre-close vs. Closed/Actual), Projected Income & OpEx,
 * Construction / CapEx Budget, and institutional ratios (LTC/LTV, Yield on Cost, Cap Rate,
 * Expense Ratio, Debt Yield, DSCR, Stabilized Value, and Projected Value Creation).
 */

import {
  itemizedExpenses,
  itemizedIncome,
  parseStatisticsDetail,
  resolveProfileMode,
  sumLines,
  type LineItem,
  type ProjectStatisticsDetail,
  type StatisticsProfileMode,
} from "./project-statistics-detail";

export interface ProjectStatisticsInput {
  status?: string;
  dealType: string;
  propertyCategory?: string | null;
  /** JSON string (as stored) or an already-parsed detail object (live editor preview). */
  statisticsDetail?: string | ProjectStatisticsDetail | null;
  purchasePrice: number;
  loanAmount: number;
  squareFeet: number;
  lotAreaSqFt?: number | null;
  storeys?: number | null;
  units?: number | null;
  inPlaceNoi?: number | null;
  occupancyPct?: number | null;
  waltYears?: number | null;
  capitalStackMode?: string | null;
  seniorDebtAmount?: number | null;
  seniorDebtRate?: number | null;
  mezzanineDebtAmount?: number | null;
  preferredEquityAmount?: number | null;
  sponsorEquityAmount?: number | null;
  projectedGrossIncome?: number | null;
  vacancyRatePct?: number | null;
  projectedOperatingExpenses?: number | null;
  projectedNoi?: number | null;
  exitCapRatePct?: number | null;
  landAcquisitionCost?: number | null;
  hardCosts?: number | null;
  softCosts?: number | null;
  financingCarryCosts?: number | null;
  contingencyAmount?: number | null;
}

export interface CapitalStackLayer {
  key: "SENIOR_DEBT" | "MEZZANINE" | "PREFERRED_EQUITY" | "SPONSOR_EQUITY";
  label: string;
  shortLabel: string;
  amount: number;
  pctOfTotal: number;
  detail?: string;
  colorClass: string;
}

export interface ConstructionBudgetLine {
  key: "LAND" | "HARD" | "SOFT" | "FINANCING" | "CONTINGENCY";
  label: string;
  amount: number;
  pctOfBudget: number;
  perSqFt: number | null;
  colorClass: string;
}

export interface ComputedProjectStatistics {
  profileMode: StatisticsProfileMode;
  detail: ProjectStatisticsDetail;
  isClosed: boolean;
  capitalStackLabel: string;
  isProjectedStack: boolean;

  // Uses / Total Project Cost
  hasConstructionBudget: boolean;
  constructionBudgetTotal: number;
  constructionBudgetLines: ConstructionBudgetLine[];
  totalProjectCost: number;
  costPerSqFt: number | null;
  costPerUnit: number | null;
  hardCostPerSqFt: number | null;
  contingencyPctOfHard: number | null;
  fsr: number | null;

  // Capital Stack (Sources)
  capitalStackLayers: CapitalStackLayer[];
  totalSources: number;
  totalDebt: number;
  totalEquity: number;
  debtPctOfCost: number;
  equityPctOfCost: number;
  fundingGap: number; // positive = shortfall vs totalProjectCost

  // Operating Pro-Forma (Projected Income, OpEx & NOI)
  incomeLines: LineItem[];
  expenseLines: LineItem[];
  incomeIsItemized: boolean;
  expensesAreItemized: boolean;
  projectedGrossIncome: number | null;
  vacancyRatePct: number;
  vacancyLoss: number | null;
  effectiveGrossIncome: number | null;
  projectedOperatingExpenses: number | null;
  expenseRatioPct: number | null;
  opExPerSqFt: number | null;
  opExPerUnit: number | null;
  projectedNoi: number | null;
  inPlaceNoi: number | null;

  // Institutional Return & Debt Coverage Ratios
  goingInCapRatePct: number | null;
  yieldOnCostPct: number | null;
  debtYieldPct: number | null;
  estimatedAnnualDebtService: number | null;
  dscr: number | null;
  exitCapRatePct: number | null;
  projectedStabilizedValue: number | null;
  projectedValueCreation: number | null;
  projectedProfitMarginPct: number | null;
}

/** Uses-of-funds labels depend on whether the project is a development or an existing property. */
export function usesLabel(
  key: ConstructionBudgetLine["key"],
  mode: StatisticsProfileMode
): string {
  const dev: Record<ConstructionBudgetLine["key"], string> = {
    LAND: "Land Acquisition",
    HARD: "Hard Construction Costs",
    SOFT: "Soft Costs, Consultants & Municipal DCs",
    FINANCING: "Financing, Interest Reserve & Fees",
    CONTINGENCY: "Contingency Reserve",
  };
  const income: Record<ConstructionBudgetLine["key"], string> = {
    LAND: "Purchase Price",
    HARD: "Capital Improvements / CapEx",
    SOFT: "Closing Costs, LTT & Due Diligence",
    FINANCING: "Financing & Lender / CMHC Fees",
    CONTINGENCY: "Reserves & Contingency",
  };
  return (mode === "DEVELOPMENT" ? dev : income)[key];
}

function posNum(v: number | null | undefined): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0;
}

/** Standard annual debt service assuming Canadian semi-annual / monthly 30-year amortization */
function estimateAnnualDebtService(principal: number, annualRatePct: number, amortYears = 30): number {
  if (principal <= 0) return 0;
  if (annualRatePct <= 0) return principal / amortYears;
  const r = annualRatePct / 100 / 12;
  const n = amortYears * 12;
  const monthly = (principal * (r * Math.pow(1 + r, n))) / (Math.pow(1 + r, n) - 1);
  return monthly * 12;
}

export function computeProjectStatistics(
  input: ProjectStatisticsInput
): ComputedProjectStatistics {
  const detail =
    typeof input.statisticsDetail === "string" || !input.statisticsDetail
      ? parseStatisticsDetail(input.statisticsDetail as string | null | undefined)
      : input.statisticsDetail;
  const profileMode = resolveProfileMode(detail, input);
  const isDev = profileMode === "DEVELOPMENT";
  const isClosed = input.status === "CLOSED";
  const isProjectedStack =
    input.capitalStackMode === "ACTUAL" ? false : input.capitalStackMode === "PROJECTED" ? true : !isClosed;
  const capitalStackLabel = isProjectedStack
    ? "Projected Capital Stack (Not Closed Yet)"
    : "Closed Capital Stack (Actual)";

  const sqft = posNum(input.squareFeet);
  const units = posNum(input.units);
  const lotSqft = posNum(input.lotAreaSqFt);
  const fsr = sqft > 0 && lotSqft > 0 ? Math.round((sqft / lotSqft) * 100) / 100 : null;

  // 1. Construction / CapEx Budget
  const land = posNum(input.landAcquisitionCost);
  const hard = posNum(input.hardCosts);
  const soft = posNum(input.softCosts);
  const carry = posNum(input.financingCarryCosts);
  const contingency = posNum(input.contingencyAmount);

  const constructionBudgetTotal = land + hard + soft + carry + contingency;
  const hasConstructionBudget = constructionBudgetTotal > 0;

  // Total Project Cost uses the itemized budget if entered (and >= purchasePrice or dev/rehab), otherwise purchasePrice
  const totalProjectCost = hasConstructionBudget
    ? Math.max(constructionBudgetTotal, posNum(input.purchasePrice))
    : posNum(input.purchasePrice);

  const rawBudgetLines: {
    key: ConstructionBudgetLine["key"];
    label: string;
    amount: number;
    colorClass: string;
  }[] = [
    { key: "LAND", label: usesLabel("LAND", profileMode), amount: land, colorClass: "bg-pine" },
    { key: "HARD", label: usesLabel("HARD", profileMode), amount: hard, colorClass: "bg-[#2e6b5e]" },
    { key: "SOFT", label: usesLabel("SOFT", profileMode), amount: soft, colorClass: "bg-brass" },
    { key: "FINANCING", label: usesLabel("FINANCING", profileMode), amount: carry, colorClass: "bg-[#7f8c8d]" },
    { key: "CONTINGENCY", label: usesLabel("CONTINGENCY", profileMode), amount: contingency, colorClass: "bg-[#b09a78]" },
  ];

  const constructionBudgetLines: ConstructionBudgetLine[] = rawBudgetLines
    .filter((l) => l.amount > 0)
    .map((l) => ({
      ...l,
      pctOfBudget:
        constructionBudgetTotal > 0
          ? Math.round((l.amount / constructionBudgetTotal) * 1000) / 10
          : 0,
      perSqFt: sqft > 0 ? Math.round(l.amount / sqft) : null,
    }));

  const costPerSqFt = sqft > 0 && totalProjectCost > 0 ? Math.round(totalProjectCost / sqft) : null;
  const costPerUnit = units > 0 && totalProjectCost > 0 ? Math.round(totalProjectCost / units) : null;
  const hardCostPerSqFt = sqft > 0 && hard > 0 ? Math.round(hard / sqft) : null;
  const contingencyPctOfHard =
    hard > 0 && contingency > 0 ? Math.round((contingency / hard) * 1000) / 10 : null;

  // 2. Capital Stack (Sources of Funds)
  const seniorDebt =
    input.seniorDebtAmount !== null && input.seniorDebtAmount !== undefined
      ? Math.max(0, input.seniorDebtAmount)
      : posNum(input.loanAmount);
  const mezzDebt = posNum(input.mezzanineDebtAmount);
  const prefEquity = posNum(input.preferredEquityAmount);

  // If sponsor equity wasn't entered explicitly, infer the balance required to fund totalProjectCost
  const inferredSponsorEquity = Math.max(0, totalProjectCost - seniorDebt - mezzDebt - prefEquity);
  const sponsorEquity =
    input.sponsorEquityAmount !== null && input.sponsorEquityAmount !== undefined
      ? Math.max(0, input.sponsorEquityAmount)
      : inferredSponsorEquity;

  const totalDebt = seniorDebt + mezzDebt;
  const totalEquity = prefEquity + sponsorEquity;
  const totalSources = totalDebt + totalEquity;
  const denominator = totalSources > 0 ? totalSources : totalProjectCost;

  const rawLayers: {
    key: CapitalStackLayer["key"];
    label: string;
    shortLabel: string;
    amount: number;
    detail?: string;
    colorClass: string;
  }[] = [
    {
      key: "SENIOR_DEBT",
      label:
        isDev || input.dealType === "GROUND_UP_DEVELOPMENT"
          ? "Senior Construction Debt"
          : "Senior Mortgage Debt",
      shortLabel: "Senior Debt",
      amount: seniorDebt,
      detail: input.seniorDebtRate ? `@ ${input.seniorDebtRate.toFixed(2)}%` : undefined,
      colorClass: "bg-pine",
    },
    {
      key: "MEZZANINE",
      label: "Mezzanine / 2nd Mortgage / VTB",
      shortLabel: "Mezzanine",
      amount: mezzDebt,
      colorClass: "bg-[#3f7a6d]",
    },
    {
      key: "PREFERRED_EQUITY",
      label: "JV / Preferred LP Equity",
      shortLabel: "JV / Pref Equity",
      amount: prefEquity,
      colorClass: "bg-brass",
    },
    {
      key: "SPONSOR_EQUITY",
      label: "Sponsor / Owner Common Equity",
      shortLabel: "Sponsor Equity",
      amount: sponsorEquity,
      colorClass: "bg-[#8d7654]",
    },
  ];

  const capitalStackLayers: CapitalStackLayer[] = rawLayers
    .filter((l) => l.amount > 0)
    .map((l) => ({
      ...l,
      pctOfTotal: denominator > 0 ? Math.round((l.amount / denominator) * 1000) / 10 : 0,
    }));

  const debtPctOfCost =
    totalProjectCost > 0 ? Math.round((totalDebt / totalProjectCost) * 1000) / 10 : 0;
  const equityPctOfCost =
    totalProjectCost > 0 ? Math.round((totalEquity / totalProjectCost) * 1000) / 10 : 0;
  const fundingGap = Math.max(0, totalProjectCost - totalSources);

  // 3. Projected Operating Pro-Forma (Income, OpEx & NOI)
  // Itemized income / expense categories take precedence over the single-line totals
  const incomeLines = itemizedIncome(detail);
  const expenseLines = itemizedExpenses(detail);
  const incomeIsItemized = incomeLines.length > 0;
  const expensesAreItemized = expenseLines.length > 0;
  const projectedGrossIncome =
    (incomeIsItemized ? sumLines(incomeLines) : posNum(input.projectedGrossIncome)) || null;
  const vacancyRatePct =
    typeof input.vacancyRatePct === "number" && input.vacancyRatePct >= 0
      ? input.vacancyRatePct
      : typeof input.occupancyPct === "number" && input.occupancyPct > 0 && input.occupancyPct <= 100
        ? Math.round((100 - input.occupancyPct) * 10) / 10
        : 3.5;

  const vacancyLoss = projectedGrossIncome
    ? Math.round(projectedGrossIncome * (vacancyRatePct / 100))
    : null;
  const effectiveGrossIncome =
    projectedGrossIncome && vacancyLoss !== null
      ? projectedGrossIncome - vacancyLoss
      : null;

  const projectedOperatingExpenses =
    (expensesAreItemized ? sumLines(expenseLines) : posNum(input.projectedOperatingExpenses)) ||
    null;
  const computedNoi =
    effectiveGrossIncome !== null && projectedOperatingExpenses !== null
      ? Math.max(0, effectiveGrossIncome - projectedOperatingExpenses)
      : null;

  const projectedNoi =
    (incomeIsItemized || expensesAreItemized
      ? computedNoi
      : posNum(input.projectedNoi) || computedNoi) || null;
  const inPlaceNoi = posNum(input.inPlaceNoi) || null;

  const expenseRatioPct =
    effectiveGrossIncome && projectedOperatingExpenses
      ? Math.round((projectedOperatingExpenses / effectiveGrossIncome) * 1000) / 10
      : null;
  const opExPerSqFt =
    sqft > 0 && projectedOperatingExpenses
      ? Math.round((projectedOperatingExpenses / sqft) * 100) / 100
      : null;
  const opExPerUnit =
    units > 0 && projectedOperatingExpenses
      ? Math.round(projectedOperatingExpenses / units)
      : null;

  // 4. Return & Debt Ratios
  const referenceNoi = projectedNoi || inPlaceNoi;
  const goingInCapRatePct =
    inPlaceNoi && posNum(input.purchasePrice) > 0
      ? Math.round((inPlaceNoi / posNum(input.purchasePrice)) * 10000) / 100
      : null;
  const yieldOnCostPct =
    projectedNoi && totalProjectCost > 0
      ? Math.round((projectedNoi / totalProjectCost) * 10000) / 100
      : null;
  const debtYieldPct =
    referenceNoi && totalDebt > 0
      ? Math.round((referenceNoi / totalDebt) * 10000) / 100
      : null;

  const effectiveRate =
    typeof input.seniorDebtRate === "number" && input.seniorDebtRate > 0
      ? input.seniorDebtRate
      : 5.25;
  const estimatedAnnualDebtService =
    totalDebt > 0 ? Math.round(estimateAnnualDebtService(totalDebt, effectiveRate, 30)) : null;
  const dscr =
    referenceNoi && estimatedAnnualDebtService && estimatedAnnualDebtService > 0
      ? Math.round((referenceNoi / estimatedAnnualDebtService) * 100) / 100
      : null;

  const exitCapRatePct = posNum(input.exitCapRatePct) || null;
  const projectedStabilizedValue =
    projectedNoi && exitCapRatePct
      ? Math.round(projectedNoi / (exitCapRatePct / 100))
      : null;
  const projectedValueCreation =
    projectedStabilizedValue && totalProjectCost > 0
      ? projectedStabilizedValue - totalProjectCost
      : null;
  const projectedProfitMarginPct =
    projectedValueCreation !== null && totalProjectCost > 0
      ? Math.round((projectedValueCreation / totalProjectCost) * 1000) / 10
      : null;

  return {
    profileMode,
    detail,
    isClosed,
    capitalStackLabel,
    isProjectedStack,
    hasConstructionBudget,
    constructionBudgetTotal,
    constructionBudgetLines,
    totalProjectCost,
    costPerSqFt,
    costPerUnit,
    hardCostPerSqFt,
    contingencyPctOfHard,
    fsr,
    capitalStackLayers,
    totalSources,
    totalDebt,
    totalEquity,
    debtPctOfCost,
    equityPctOfCost,
    fundingGap,
    incomeLines,
    expenseLines,
    incomeIsItemized,
    expensesAreItemized,
    projectedGrossIncome,
    vacancyRatePct,
    vacancyLoss,
    effectiveGrossIncome,
    projectedOperatingExpenses,
    expenseRatioPct,
    opExPerSqFt,
    opExPerUnit,
    projectedNoi,
    inPlaceNoi,
    goingInCapRatePct,
    yieldOnCostPct,
    debtYieldPct,
    estimatedAnnualDebtService,
    dscr,
    exitCapRatePct,
    projectedStabilizedValue,
    projectedValueCreation,
    projectedProfitMarginPct,
  };
}
