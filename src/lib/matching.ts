import type { Provider, Project, ServiceRequirement } from "@prisma/client";
import { parseJsonArray } from "./constants";

export interface MatchBreakdown {
  assetClassScore: number;
  dealSizeScore: number;
  geographyScore: number;
  trackRecordScore: number;
  turnaroundScore: number;
}

export interface ProviderMatchResult {
  provider: Provider;
  score: number;
  tier: "STRONG_MATCH" | "GOOD_MATCH" | "PARTIAL_MATCH";
  breakdown: MatchBreakdown;
  reasons: string[];
  caveats: string[];
  alreadyInvited: boolean;
  hasBid: boolean;
}

/**
 * Transparent, explainable 0-100 scoring model for matching a Canadian CRE
 * service provider against a specific project and service requirement.
 */
export function scoreProviderForRequirement(
  provider: Provider,
  project: Project,
  requirement: ServiceRequirement,
  opts?: { alreadyInvited?: boolean; hasBid?: boolean }
): ProviderMatchResult | null {
  const secondaryCategories = parseJsonArray(provider.secondaryCategories);
  const isPrimaryCategory = provider.category === requirement.category;
  const isSecondaryCategory = secondaryCategories.includes(requirement.category);

  if (!isPrimaryCategory && !isSecondaryCategory) {
    return null;
  }

  const assetClasses = parseJsonArray(provider.assetClasses);
  const regionsServed = parseJsonArray(provider.regionsServed);
  const dealTypes = parseJsonArray(provider.dealTypes);
  const credentials = parseJsonArray(provider.credentials);

  const reasons: string[] = [];
  const caveats: string[] = [];

  // 1. Asset Class + Deal Type Alignment (max 25)
  let assetClassScore = 0;
  if (assetClasses.includes(project.assetClass)) {
    assetClassScore += 18;
    reasons.push(`Active in ${project.assetClass.toLowerCase().replace("_", " ")} assets`);
  } else if (assetClasses.includes("ALL")) {
    assetClassScore += 14;
  } else {
    assetClassScore += 5;
    caveats.push(`Limited listed ${project.assetClass.toLowerCase().replace("_", " ")} focus`);
  }

  if (dealTypes.includes(project.dealType)) {
    assetClassScore += 7;
  } else {
    assetClassScore += 2;
  }

  if (!isPrimaryCategory) {
    assetClassScore = Math.max(4, assetClassScore - 5);
    caveats.push("Secondary practice area");
  }

  // 2. Deal Size Appetite (max 25)
  const relevantSize =
    requirement.category === "LENDER" && project.loanAmount > 0
      ? project.loanAmount
      : project.purchasePrice;

  let dealSizeScore = 0;
  if (relevantSize >= provider.minDealSize && relevantSize <= provider.maxDealSize) {
    dealSizeScore = 25;
    reasons.push("Deal size squarely in appetite");
  } else if (
    relevantSize >= provider.minDealSize * 0.7 &&
    relevantSize <= provider.maxDealSize * 1.35
  ) {
    dealSizeScore = 15;
    caveats.push("Near edge of typical deal size band");
  } else {
    dealSizeScore = 5;
    caveats.push("Outside standard deal size range");
  }

  // 3. Provincial Coverage (max 20)
  let geographyScore = 0;
  if (regionsServed.includes(project.region)) {
    geographyScore = 20;
    reasons.push(`Direct ${project.region} provincial coverage`);
  } else if (regionsServed.includes("ALL_CA")) {
    geographyScore = 17;
    reasons.push("National Canadian coverage");
  } else {
    geographyScore = 8;
    caveats.push(`Based in ${provider.hqRegion}; confirm ${project.region} licensing`);
  }

  // 4. Track Record & Credentials (max 15)
  let trackRecordScore = 0;
  if (provider.verified) trackRecordScore += 4;
  if (provider.rating >= 4.8) {
    trackRecordScore += 6;
  } else if (provider.rating >= 4.5) {
    trackRecordScore += 4;
  } else {
    trackRecordScore += 2;
  }
  if (provider.completedDeals >= 50) {
    trackRecordScore += 5;
    reasons.push(`${provider.completedDeals}+ closed Canadian mandates`);
  } else if (provider.completedDeals >= 20) {
    trackRecordScore += 3;
  } else {
    trackRecordScore += 1;
  }
  if (credentials.length > 0 && reasons.length < 4) {
    reasons.push(credentials[0]);
  }

  // 5. Turnaround & Availability (max 15)
  let turnaroundScore = 0;
  if (provider.availability === "AVAILABLE") {
    turnaroundScore += 8;
  } else if (provider.availability === "LIMITED") {
    turnaroundScore += 4;
    caveats.push("Limited current bandwidth");
  } else {
    turnaroundScore += 1;
    caveats.push("Currently at capacity");
  }

  const daysToClose = Math.max(
    1,
    Math.ceil((new Date(project.targetCloseDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  );
  if (provider.typicalTurnaroundDays <= Math.max(14, daysToClose * 0.65)) {
    turnaroundScore += 7;
    reasons.push(`~${provider.typicalTurnaroundDays}-day turnaround fits timeline`);
  } else if (provider.typicalTurnaroundDays <= daysToClose) {
    turnaroundScore += 4;
  } else {
    turnaroundScore += 1;
    caveats.push(`Typical ${provider.typicalTurnaroundDays}d turnaround may be tight`);
  }

  const score = Math.min(
    100,
    Math.round(
      assetClassScore + dealSizeScore + geographyScore + trackRecordScore + turnaroundScore
    )
  );

  const tier =
    score >= 82 ? "STRONG_MATCH" : score >= 65 ? "GOOD_MATCH" : "PARTIAL_MATCH";

  return {
    provider,
    score,
    tier,
    breakdown: {
      assetClassScore,
      dealSizeScore,
      geographyScore,
      trackRecordScore,
      turnaroundScore,
    },
    reasons: reasons.slice(0, 4),
    caveats: caveats.slice(0, 3),
    alreadyInvited: Boolean(opts?.alreadyInvited),
    hasBid: Boolean(opts?.hasBid),
  };
}

/**
 * Estimates annual debt service (principal + interest) using Canadian semi-annual
 * compounding convention for fixed mortgages or monthly for floating.
 */
export function calculateAnnualDebtService(
  loanAmount: number | null | undefined,
  interestRatePct: number | null | undefined,
  amortizationYears: number | null | undefined
): number | null {
  if (!loanAmount || !interestRatePct || loanAmount <= 0 || interestRatePct <= 0) {
    return null;
  }
  if (!amortizationYears || amortizationYears <= 0) {
    return loanAmount * (interestRatePct / 100);
  }
  // Canadian semi-annual compounding -> effective monthly rate
  const semiAnnual = interestRatePct / 100 / 2;
  const monthlyRate = Math.pow(1 + semiAnnual, 2 / 12) - 1;
  const n = amortizationYears * 12;
  const factor = (monthlyRate * Math.pow(1 + monthlyRate, n)) / (Math.pow(1 + monthlyRate, n) - 1);
  return loanAmount * factor * 12;
}
