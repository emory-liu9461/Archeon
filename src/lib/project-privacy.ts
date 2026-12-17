import type { AssetClass, DealType } from "./constants";

export type MarketDisclosureLevel =
  | "ANONYMOUS_TEASER"
  | "SUMMARY_LISTING"
  | "FULL_PUBLIC"
  | "CUSTOM";

export type InfoRequestUnlockLevel = "PROJECT_DETAILS" | "FULL_DATA";

export type ViewerAccessTier = "OWNER" | "ENGAGED" | "INFO_APPROVED" | "MARKET";

export interface MarketPrivacyConfig {
  marketDisclosureLevel: MarketDisclosureLevel;
  showOwnerNameToMarket: boolean;
  showProjectNameToMarket: boolean;
  showAddressToMarket: boolean;
  showDetailedStatsToMarket: boolean;
  infoRequestUnlockLevel: InfoRequestUnlockLevel;
}

export const MARKET_DISCLOSURE_PRESETS: {
  value: Exclude<MarketDisclosureLevel, "CUSTOM">;
  label: string;
  shortLabel: string;
  description: string;
  example: string;
  flags: {
    showOwnerNameToMarket: boolean;
    showProjectNameToMarket: boolean;
    showAddressToMarket: boolean;
    showDetailedStatsToMarket: boolean;
  };
}[] = [
  {
    value: "ANONYMOUS_TEASER",
    label: "Blind Market Teaser (Lowest Info)",
    shortLabel: "Blind Teaser",
    description:
      "Market only sees city, property type, and approximate size range. Owner name, project name, street address, and detailed financials stay hidden until you approve an info request.",
    example: "Toronto Residential Rental Building · CA$40M–$55M",
    flags: {
      showOwnerNameToMarket: false,
      showProjectNameToMarket: false,
      showAddressToMarket: false,
      showDetailedStatsToMarket: false,
    },
  },
  {
    value: "SUMMARY_LISTING",
    label: "Named Project Summary (Owner & Address Hidden)",
    shortLabel: "Project Summary",
    description:
      "Market sees the project name and city/province. Owner identity, exact street address, and detailed operating statistics unlock after an approved information request.",
    example: "King West Rental Acquisition · Toronto, ON · Owner & Address Hidden",
    flags: {
      showOwnerNameToMarket: false,
      showProjectNameToMarket: true,
      showAddressToMarket: false,
      showDetailedStatsToMarket: false,
    },
  },
  {
    value: "FULL_PUBLIC",
    label: "Full Market Transparency",
    shortLabel: "Full Public",
    description:
      "Verified Canadian service providers can view owner name, project name, street address, and full building/financial statistics immediately.",
    example: "Full name, address, NOI, cap rate & building statistics visible",
    flags: {
      showOwnerNameToMarket: true,
      showProjectNameToMarket: true,
      showAddressToMarket: true,
      showDetailedStatsToMarket: true,
    },
  },
];

export function inferDisclosureLevelFromFlags(flags: {
  showOwnerNameToMarket: boolean;
  showProjectNameToMarket: boolean;
  showAddressToMarket: boolean;
  showDetailedStatsToMarket: boolean;
}): MarketDisclosureLevel {
  if (
    !flags.showOwnerNameToMarket &&
    !flags.showProjectNameToMarket &&
    !flags.showAddressToMarket &&
    !flags.showDetailedStatsToMarket
  ) {
    return "ANONYMOUS_TEASER";
  }
  if (
    !flags.showOwnerNameToMarket &&
    flags.showProjectNameToMarket &&
    !flags.showAddressToMarket &&
    !flags.showDetailedStatsToMarket
  ) {
    return "SUMMARY_LISTING";
  }
  if (
    flags.showOwnerNameToMarket &&
    flags.showProjectNameToMarket &&
    flags.showAddressToMarket &&
    flags.showDetailedStatsToMarket
  ) {
    return "FULL_PUBLIC";
  }
  return "CUSTOM";
}

const ASSET_TEASER_NOUNS: Record<string, { existing: string; development: string }> = {
  MULTIFAMILY: {
    existing: "Residential Rental Building",
    development: "Residential Rental Development",
  },
  INDUSTRIAL: {
    existing: "Industrial / Logistics Facility",
    development: "Industrial Development Site",
  },
  MIXED_USE: {
    existing: "Mixed-Use Commercial Building",
    development: "Mixed-Use Development Site",
  },
  OFFICE: {
    existing: "Commercial Office Building",
    development: "Commercial Office Repositioning",
  },
  RETAIL: {
    existing: "Commercial Retail Property",
    development: "Retail Commercial Development",
  },
  HOSPITALITY: {
    existing: "Hospitality / Hotel Property",
    development: "Hotel Development Project",
  },
  SELF_STORAGE: {
    existing: "Self-Storage Facility",
    development: "Self-Storage Development Site",
  },
  DATA_CENTER: {
    existing: "Data Centre Facility",
    development: "Data Centre Development Site",
  },
};

/**
 * Generates the lowest-disclosure institutional teaser title, e.g.:
 * "Toronto Residential Rental Building" or "Vancouver Mixed-Use Development Site"
 */
export function buildAnonymousTeaserTitle(input: {
  city: string;
  assetClass: AssetClass | string;
  dealType: DealType | string;
}): string {
  const entry = ASSET_TEASER_NOUNS[input.assetClass] ?? {
    existing: "Commercial Real Estate Property",
    development: "Commercial Development Site",
  };
  const noun =
    input.dealType === "GROUND_UP_DEVELOPMENT" ? entry.development : entry.existing;
  return `${input.city} ${noun}`;
}

export function formatPriceBand(price: number): string {
  if (!price || price <= 0) return "Confidential";
  if (price < 5_000_000) return "Under CA$5M";
  if (price < 15_000_000) return "CA$5M – CA$15M";
  if (price < 30_000_000) return "CA$15M – CA$30M";
  if (price < 55_000_000) return "CA$30M – CA$55M";
  if (price < 100_000_000) return "CA$55M – CA$100M";
  return "CA$100M+";
}

export function formatAreaBand(sqft: number): string {
  if (!sqft || sqft <= 0) return "Confidential";
  if (sqft < 25_000) return "Under 25K SF";
  if (sqft < 75_000) return "25K – 75K SF";
  if (sqft < 150_000) return "75K – 150K SF";
  if (sqft < 300_000) return "150K – 300K SF";
  return "300K+ SF";
}

export interface PrivacyViewMetadata {
  accessTier: ViewerAccessTier;
  marketDisclosureLevel: MarketDisclosureLevel;
  infoRequestUnlockLevel: InfoRequestUnlockLevel;
  visibleFields: {
    ownerName: boolean;
    projectName: boolean;
    address: boolean;
    detailedStats: boolean;
    operatingFinancials: boolean;
  };
  requestStatus: "NONE" | "PENDING" | "APPROVED" | "DECLINED";
  teaserTitle: string;
  priceBand: string;
  areaBand: string;
}

export interface RedactableProjectInput {
  id: string;
  code: string;
  name: string;
  sponsorName: string;
  sponsorContact: string;
  address: string;
  city: string;
  region: string;
  dealType: string;
  assetClass: string;
  description: string;
  purchasePrice: number;
  loanAmount: number;
  squareFeet: number;
  lotAreaSqFt?: number | null;
  storeys?: number | null;
  units?: number | null;
  zoningCode?: string | null;
  inPlaceNoi?: number | null;
  occupancyPct?: number | null;
  waltYears?: number | null;
  marketDisclosureLevel?: string | null;
  showOwnerNameToMarket?: boolean | null;
  showProjectNameToMarket?: boolean | null;
  showAddressToMarket?: boolean | null;
  showDetailedStatsToMarket?: boolean | null;
  infoRequestUnlockLevel?: string | null;
}

/**
 * Applies Building Owner staged-disclosure privacy rules server-side so unapproved
 * market viewers never receive confidential owner names, project names, exact street
 * addresses, or detailed financials over the wire.
 *
 * Tiers:
 * - OWNER: Full data
 * - ENGAGED (awarded/assigned provider): Full data
 * - INFO_APPROVED (info request approved or owner-invited): Unlocks project name,
 *   owner name, street address, and core deal stats (or full data if configured/granted)
 * - MARKET (unengaged browse): Strictly enforces the 4 market visibility toggles
 */
export function redactProjectForViewer<T extends RedactableProjectInput>(
  project: T,
  ctx: {
    accessTier: ViewerAccessTier;
    requestStatus?: "NONE" | "PENDING" | "APPROVED" | "DECLINED";
    grantedLevel?: "INFO_APPROVED" | "FULL_DATA" | null;
  }
): T & { privacyMeta: PrivacyViewMetadata } {
  const disclosureLevel = (project.marketDisclosureLevel ||
    "ANONYMOUS_TEASER") as MarketDisclosureLevel;
  const unlockLevel = (project.infoRequestUnlockLevel ||
    "PROJECT_DETAILS") as InfoRequestUnlockLevel;

  const teaserTitle = buildAnonymousTeaserTitle({
    city: project.city,
    assetClass: project.assetClass,
    dealType: project.dealType,
  });
  const priceBand = formatPriceBand(project.purchasePrice);
  const areaBand = formatAreaBand(project.squareFeet);

  const showOwnerMarket = Boolean(project.showOwnerNameToMarket);
  const showNameMarket = Boolean(project.showProjectNameToMarket);
  const showAddressMarket = Boolean(project.showAddressToMarket);
  const showStatsMarket = Boolean(project.showDetailedStatsToMarket);

  let visibleFields = {
    ownerName: showOwnerMarket,
    projectName: showNameMarket,
    address: showAddressMarket,
    detailedStats: showStatsMarket,
    operatingFinancials: showStatsMarket,
  };

  if (ctx.accessTier === "OWNER" || ctx.accessTier === "ENGAGED") {
    visibleFields = {
      ownerName: true,
      projectName: true,
      address: true,
      detailedStats: true,
      operatingFinancials: true,
    };
  } else if (ctx.accessTier === "INFO_APPROVED") {
    const grantFull = ctx.grantedLevel === "FULL_DATA" || unlockLevel === "FULL_DATA";
    visibleFields = {
      ownerName: true,
      projectName: true,
      address: true,
      detailedStats: true,
      operatingFinancials: grantFull || showStatsMarket,
    };
  }

  const redactedDescription =
    visibleFields.projectName && visibleFields.detailedStats
      ? project.description
      : `${teaserTitle} in ${project.city}, ${project.region} (${priceBand}, ${areaBand}). Submit an information request to unlock full deal brief, owner details, and project statistics.`;

  const privacyMeta: PrivacyViewMetadata = {
    accessTier: ctx.accessTier,
    marketDisclosureLevel: disclosureLevel,
    infoRequestUnlockLevel: unlockLevel,
    visibleFields,
    requestStatus: ctx.requestStatus ?? "NONE",
    teaserTitle,
    priceBand,
    areaBand,
  };

  return {
    ...project,
    name: visibleFields.projectName ? project.name : teaserTitle,
    sponsorName: visibleFields.ownerName
      ? project.sponsorName
      : "Confidential Building Owner",
    sponsorContact: visibleFields.ownerName
      ? project.sponsorContact
      : "Shared upon info request approval",
    address: visibleFields.address
      ? project.address
      : `${project.city}, ${project.region} (Address confidential)`,
    description: redactedDescription,
    purchasePrice: visibleFields.detailedStats ? project.purchasePrice : 0,
    loanAmount: visibleFields.detailedStats ? project.loanAmount : 0,
    squareFeet: visibleFields.detailedStats ? project.squareFeet : 0,
    lotAreaSqFt: visibleFields.detailedStats ? project.lotAreaSqFt ?? null : null,
    storeys: visibleFields.detailedStats ? project.storeys ?? null : null,
    units: visibleFields.detailedStats ? project.units ?? null : null,
    zoningCode: visibleFields.detailedStats ? project.zoningCode ?? null : null,
    inPlaceNoi: visibleFields.operatingFinancials ? project.inPlaceNoi ?? null : null,
    occupancyPct: visibleFields.operatingFinancials ? project.occupancyPct ?? null : null,
    waltYears: visibleFields.operatingFinancials ? project.waltYears ?? null : null,
    ...(visibleFields.operatingFinancials
      ? {}
      : {
          seniorDebtAmount: null,
          seniorDebtRate: null,
          mezzanineDebtAmount: null,
          preferredEquityAmount: null,
          sponsorEquityAmount: null,
          projectedGrossIncome: null,
          vacancyRatePct: null,
          projectedOperatingExpenses: null,
          projectedNoi: null,
          exitCapRatePct: null,
          landAcquisitionCost: null,
          hardCosts: null,
          softCosts: null,
          financingCarryCosts: null,
          contingencyAmount: null,
          statisticsDetail: "{}",
        }),
    privacyMeta,
  };
}
