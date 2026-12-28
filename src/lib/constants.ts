export type DealType =
  | "ACQUISITION"
  | "REFINANCE"
  | "GROUND_UP_DEVELOPMENT"
  | "VALUE_ADD_REHAB"
  | "DISPOSITION";

export type AssetClass =
  | "MULTIFAMILY"
  | "INDUSTRIAL"
  | "OFFICE"
  | "RETAIL"
  | "MIXED_USE"
  | "HOSPITALITY"
  | "SELF_STORAGE"
  | "DATA_CENTER";

export type ServiceCategory =
  | "LENDER"
  | "LEGAL_COUNSEL"
  | "APPRAISER"
  | "ENVIRONMENTAL"
  | "ENGINEERING_PCA"
  | "PLANNER"
  | "TITLE_ESCROW"
  | "SURVEYOR"
  | "INSURANCE"
  | "ARCHITECT"
  | "COST_CONSULTANT"
  | "TAX_ADVISOR"
  | "PROPERTY_MANAGER"
  | "COMMERCIAL_BROKER"
  | "MORTGAGE_BROKER"
  | "TRAFFIC_CONSULTANT"
  | "ENERGY_CONSULTANT"
  | "GEOTECHNICAL"
  | "STRUCTURAL_ENGINEER"
  | "MEP_ENGINEER"
  | "CIVIL_ENGINEER"
  | "GENERAL_CONTRACTOR"
  | "PROJECT_MANAGER"
  | "ACOUSTIC_CONSULTANT"
  | "HERITAGE_CONSULTANT"
  | "EQUITY_RAISER";

export type MilestonePhase =
  | "FINANCING"
  | "LEGAL_TITLE"
  | "VALUATION_TECHNICAL"
  | "ENTITLEMENTS_PLANNING"
  | "CLOSING";

export type PropertyCategory =
  | "EXISTING_COMMERCIAL"
  | "INDUSTRIAL"
  | "LAND_FOR_DEVELOPMENT"
  | "MULTIFAMILY_EXISTING"
  | "VALUE_ADD_CONVERSION";

export const PROPERTY_ENTRY_TYPES: {
  value: PropertyCategory;
  label: string;
  subtitle: string;
  defaultDealType: DealType;
  defaultAssetClass: AssetClass;
  defaultZoning: string;
  defaultFlags: string[];
}[] = [
  {
    value: "EXISTING_COMMERCIAL",
    label: "Existing Commercial",
    subtitle: "Stabilized office, retail, or urban mixed-use property acquisition or refinance",
    defaultDealType: "ACQUISITION",
    defaultAssetClass: "MIXED_USE",
    defaultZoning: "CR 3.0 (Commercial-Residential)",
    defaultFlags: [],
  },
  {
    value: "INDUSTRIAL",
    label: "Industrial / Logistics",
    subtitle: "Warehouse, distribution facility, manufacturing, or industrial outdoor storage",
    defaultDealType: "ACQUISITION",
    defaultAssetClass: "INDUSTRIAL",
    defaultZoning: "E2 / M1 Employment Industrial",
    defaultFlags: ["SYNDICATED_LP_TAX"],
  },
  {
    value: "LAND_FOR_DEVELOPMENT",
    label: "Ground-Up Development (New Build + Land)",
    subtitle: "New build on development land — infill site, land assembly, or ground-up commercial / rental tower",
    defaultDealType: "GROUND_UP_DEVELOPMENT",
    defaultAssetClass: "MIXED_USE",
    defaultZoning: "CD-1 / Rezoning Target (FSR 5.0)",
    defaultFlags: ["REZONING_REQUIRED", "CMHC_MLI_SELECT"],
  },
  {
    value: "MULTIFAMILY_EXISTING",
    label: "Existing Building · Multifamily",
    subtitle: "Existing rental apartment building targeting CMHC MLI Select or LifeCo debt",
    defaultDealType: "ACQUISITION",
    defaultAssetClass: "MULTIFAMILY",
    defaultZoning: "RA2 / RM-4 Residential Apartment",
    defaultFlags: ["CMHC_MLI_SELECT"],
  },
  {
    value: "VALUE_ADD_CONVERSION",
    label: "Existing Building · Value-Add / Repositioning",
    subtitle: "Existing building undergoing major CapEx, heritage loft repositioning, or adaptive reuse (not bare land)",
    defaultDealType: "VALUE_ADD_REHAB",
    defaultAssetClass: "OFFICE",
    defaultZoning: "CRE / Heritage Commercial Loft",
    defaultFlags: ["HERITAGE_OR_CONVERSION", "ENVIRONMENTAL_HISTORY"],
  },
];

export const DEAL_TYPES: { value: DealType; label: string; shortLabel: string; description: string }[] = [
  {
    value: "ACQUISITION",
    label: "Existing Building Acquisition",
    shortLabel: "Existing · Acquisition",
    description: "Purchasing an existing stabilized Canadian commercial building with debt financing and full third-party diligence.",
  },
  {
    value: "GROUND_UP_DEVELOPMENT",
    label: "Ground-Up Development (New Build + Land)",
    shortLabel: "New Build · Development",
    description: "New building constructed on development land — requiring entitlements, planning, architecture, PQS quantity surveying, and construction financing.",
  },
  {
    value: "VALUE_ADD_REHAB",
    label: "Value-Add / Repositioning (Existing Building)",
    shortLabel: "Existing · Value-Add",
    description: "Existing building undergoing adaptive reuse, major CapEx renovation, or lease-up repositioning (with bridge debt, PCA/CapEx validation, and design consultants).",
  },
  {
    value: "REFINANCE",
    label: "Debt Refinance",
    shortLabel: "Refinance",
    description: "Recapitalizing an existing asset with CMHC MLI Select, Canadian LifeCo, or Schedule I bank permanent debt.",
  },
  {
    value: "DISPOSITION",
    label: "Asset Disposition",
    shortLabel: "Disposition",
    description: "Preparing an institutional Canadian asset for sale with vendor diligence packages, legal counsel, and capital gains/tax structuring.",
  },
];

export const ASSET_CLASSES: { value: AssetClass; label: string }[] = [
  { value: "MULTIFAMILY", label: "Purpose-Built Multifamily" },
  { value: "INDUSTRIAL", label: "Industrial & Logistics" },
  { value: "MIXED_USE", label: "Mixed-Use Urban" },
  { value: "OFFICE", label: "Office & Heritage Loft" },
  { value: "RETAIL", label: "Retail & Grocery-Anchored" },
  { value: "HOSPITALITY", label: "Hospitality & Hotel" },
  { value: "SELF_STORAGE", label: "Self-Storage" },
  { value: "DATA_CENTER", label: "Data Centre & Mission Critical" },
];

export const SERVICE_CATEGORIES: Record<
  ServiceCategory,
  {
    label: string;
    shortLabel: string;
    detailLabel: string;
    phase: MilestonePhase;
    description: string;
    isLender?: boolean;
  }
> = {
  LENDER: {
    label: "Lender",
    shortLabel: "Lender",
    detailLabel: "Commercial Lender / Debt Capital (CMHC, LifeCo, Bank, Bridge)",
    phase: "FINANCING",
    description: "CMHC MLI Select, Schedule I bank, Canadian LifeCo, bridge, and construction financing term sheets.",
    isLender: true,
  },
  LEGAL_COUNSEL: {
    label: "Real Estate Lawyer",
    shortLabel: "Real Estate Lawyer",
    detailLabel: "Commercial Real Estate Legal Counsel",
    phase: "LEGAL_TITLE",
    description: "APS negotiation, title & off-title requisitions, LP/co-ownership structuring, loan security, and closing.",
  },
  APPRAISER: {
    label: "Appraiser",
    shortLabel: "Appraiser",
    detailLabel: "Commercial Appraiser (AACI / CUSPAP)",
    phase: "VALUATION_TECHNICAL",
    description: "Appraisal Institute of Canada (AACI / CUSPAP) lender-compliant As-Is, As-Stabilized, or As-Complete valuations.",
  },
  ENVIRONMENTAL: {
    label: "Environmental",
    shortLabel: "Environmental",
    detailLabel: "Environmental Consultant (CSA Z768/Z769 ESA)",
    phase: "VALUATION_TECHNICAL",
    description: "CSA Z768 Phase I & Z769 Phase II ESAs, Record of Site Condition (RSC), and Designated Substance Surveys (DSS).",
  },
  ENGINEERING_PCA: {
    label: "Building Engineer",
    shortLabel: "Building Engineer",
    detailLabel: "Building Science & PCA Engineer (ASTM E2018)",
    phase: "VALUATION_TECHNICAL",
    description: "ASTM E2018 Property Condition Assessments, building envelope audits, CMHC energy modelling, and 10-year CapEx plans.",
  },
  PLANNER: {
    label: "Land Planner",
    shortLabel: "Land Planner",
    detailLabel: "Land Use & Entitlement Planner (RPP / MCIP)",
    phase: "ENTITLEMENTS_PLANNING",
    description: "Official Plan & Zoning By-Law Amendments (OPA/ZBA), Site Plan Approvals (SPA), Development Permits, and municipal liaison.",
  },
  TITLE_ESCROW: {
    label: "Title Insurance",
    shortLabel: "Title Insurance",
    detailLabel: "Commercial Title Insurance & Closing Escrow",
    phase: "LEGAL_TITLE",
    description: "Owner and lender commercial title policies, gap coverage, zoning endorsements, and survey alternatives.",
  },
  SURVEYOR: {
    label: "Land Surveyor",
    shortLabel: "Land Surveyor",
    detailLabel: "Land Surveyor (OLS / BCLS / OAGQ / RPR)",
    phase: "LEGAL_TITLE",
    description: "Reference Plans (R-Plans), Real Property Reports (RPR), topographic surveys, and commercial strata/condo plans.",
  },
  INSURANCE: {
    label: "Insurance",
    shortLabel: "Insurance",
    detailLabel: "Commercial Property & Construction Insurance Broker",
    phase: "CLOSING",
    description: "Property, commercial general liability, course-of-construction / builder's risk, and CMHC/lender COI placement.",
  },
  ARCHITECT: {
    label: "Architect",
    shortLabel: "Architect",
    detailLabel: "Architect & Design Consultant (OAA / AIBC / OAQ)",
    phase: "ENTITLEMENTS_PLANNING",
    description: "Concept massing, FSR/GFA feasibility, DP/SPA drawings, mass-timber detailing, and heritage adaptive reuse.",
  },
  COST_CONSULTANT: {
    label: "Quantity Surveyor",
    shortLabel: "Quantity Surveyor",
    detailLabel: "Quantity Surveyor / Cost Consultant (PQS / CIQS)",
    phase: "VALUATION_TECHNICAL",
    description: "CIQS-certified Class A–D construction budgets, CCDC contract audits, and monthly lender draw certifications.",
  },
  TAX_ADVISOR: {
    label: "Tax Advisor",
    shortLabel: "Tax Advisor",
    detailLabel: "Canadian CRE Tax & Structuring Advisor (CPA)",
    phase: "LEGAL_TITLE",
    description: "LP/Trust structuring, GST/HST & QST real estate recovery, LTT/PTT planning, and capital cost allowance (CCA) studies.",
  },
  PROPERTY_MANAGER: {
    label: "Property Manager",
    shortLabel: "Property Manager",
    detailLabel: "Commercial Property Management & Operations (CPM / RPA)",
    phase: "CLOSING",
    description: "Ongoing asset operations, commercial lease administration, operating bills & tax uploads on behalf of owners, and inter-party coordination.",
  },
  COMMERCIAL_BROKER: {
    label: "Commercial Agent / Broker",
    shortLabel: "Commercial Broker",
    detailLabel: "Commercial Real Estate Sales & Leasing Brokerage",
    phase: "CLOSING",
    description: "Investment sales advisory, landlord & tenant leasing representation, BOV/OM marketing, and lease-up execution.",
  },
  MORTGAGE_BROKER: {
    label: "Mortgage Broker",
    shortLabel: "Mortgage Broker",
    detailLabel: "Commercial Debt Advisory & CMHC Mortgage Brokerage",
    phase: "FINANCING",
    description: "Capital stack structuring, CMHC MLI Select underwriting packages, and multi-lender bid placement across banks, LifeCos, and debt funds.",
  },
  TRAFFIC_CONSULTANT: {
    label: "Traffic Consultant",
    shortLabel: "Traffic Consultant",
    detailLabel: "Transportation & Traffic Impact Engineer (TIS / P.Eng.)",
    phase: "ENTITLEMENTS_PLANNING",
    description: "Municipal Transportation Impact Studies (TIS), parking ratio justifications, loading dock turning templates, and TDM plans.",
  },
  ENERGY_CONSULTANT: {
    label: "Energy Consultant",
    shortLabel: "Energy Consultant",
    detailLabel: "Building Energy Modelling & Decarbonization Advisor (CMHC / TGS / BC Step)",
    phase: "VALUATION_TECHNICAL",
    description: "CMHC MLI Select energy-efficiency scoring, ASHRAE Level II/III audits, Toronto Green Standard / BC Step Code, and net-zero retrofit roadmaps.",
  },
  GEOTECHNICAL: {
    label: "Geotechnical Engineer",
    shortLabel: "Geotechnical Engineer",
    detailLabel: "Geotechnical, Hydrogeology & Shoring Engineer (P.Eng.)",
    phase: "VALUATION_TECHNICAL",
    description: "Soil borehole testing, bearing capacity, excavation shoring, groundwater dewatering, and deep foundation recommendations.",
  },
  STRUCTURAL_ENGINEER: {
    label: "Structural Engineer",
    shortLabel: "Structural Engineer",
    detailLabel: "Commercial Structural & Seismic Engineer (P.Eng. / Struct.Eng.)",
    phase: "ENTITLEMENTS_PLANNING",
    description: "Concrete, steel, and mass-timber structural engineering, BC seismic PML upgrades, slab load certifications, and adaptive reuse modifications.",
  },
  MEP_ENGINEER: {
    label: "MEP Engineer",
    shortLabel: "MEP Engineer",
    detailLabel: "Mechanical, Electrical, Plumbing & Fire Protection Engineer (P.Eng.)",
    phase: "ENTITLEMENTS_PLANNING",
    description: "HVAC electrification, electrical service capacity upgrades, plumbing/domestic water, and NFPA sprinkler & life-safety design.",
  },
  CIVIL_ENGINEER: {
    label: "Civil Engineer",
    shortLabel: "Civil Engineer",
    detailLabel: "Civil Site Servicing & Stormwater Engineer (P.Eng.)",
    phase: "ENTITLEMENTS_PLANNING",
    description: "Municipal water/sanitary servicing capacity, Stormwater Management (SWM) reports, site grading, and functional servicing briefs.",
  },
  GENERAL_CONTRACTOR: {
    label: "General Contractor",
    shortLabel: "General Contractor",
    detailLabel: "Commercial General Contractor & Construction Manager (CCDC)",
    phase: "CLOSING",
    description: "Pre-construction pricing, CCDC 2 / CCDC 5B construction management, ground-up execution, and turnkey tenant improvements.",
  },
  PROJECT_MANAGER: {
    label: "Development Manager",
    shortLabel: "Development Manager",
    detailLabel: "Development Manager & Owner's Representative (PMP)",
    phase: "ENTITLEMENTS_PLANNING",
    description: "End-to-end building development coordination from pre-development and rezoning through permits, GC tendering, construction draws, and occupancy handover.",
  },
  ACOUSTIC_CONSULTANT: {
    label: "Acoustic Consultant",
    shortLabel: "Acoustic Consultant",
    detailLabel: "Acoustics, Noise & Vibration Engineer (P.Eng.)",
    phase: "ENTITLEMENTS_PLANNING",
    description: "Municipal environmental noise & vibration impact studies (rail, highway, HVAC), STC/IIC soundproofing, and Ontario NPC-300 compliance.",
  },
  HERITAGE_CONSULTANT: {
    label: "Heritage Consultant",
    shortLabel: "Heritage Consultant",
    detailLabel: "Heritage Impact & Conservation Specialist (CAHP)",
    phase: "ENTITLEMENTS_PLANNING",
    description: "Heritage Impact Assessments (HIA), facade conservation plans, municipal heritage board approvals, and adaptive reuse compliance.",
  },
  EQUITY_RAISER: {
    label: "Equity Capital Raiser",
    shortLabel: "Equity Capital Raiser",
    detailLabel: "JV Equity Placement, LP Syndication & Exempt Market Dealer (EMD)",
    phase: "FINANCING",
    description: "Institutional JV equity, preferred equity, co-GP capital, and Canadian Exempt Market Dealer (EMD) LP syndications.",
  },
};

export const SERVICE_CATEGORY_LIST = Object.entries(SERVICE_CATEGORIES).map(([value, meta]) => ({
  value: value as ServiceCategory,
  ...meta,
}));

export const SPECIAL_FLAGS: { value: string; label: string; description: string }[] = [
  {
    value: "CMHC_MLI_SELECT",
    label: "CMHC MLI Select Eligible",
    description: "Multifamily asset targeting CMHC insured financing via affordability, energy efficiency, or accessibility points.",
  },
  {
    value: "REZONING_REQUIRED",
    label: "Rezoning / OPA / Development Permit Needed",
    description: "Requires municipal land-use planning, zoning by-law amendment (ZBA), or site plan approval.",
  },
  {
    value: "ENVIRONMENTAL_HISTORY",
    label: "Legacy Industrial / RSC Environmental History",
    description: "Prior industrial or commercial use requiring deeper CSA Phase I/II ESA or Record of Site Condition review.",
  },
  {
    value: "HERITAGE_OR_CONVERSION",
    label: "Heritage Designation / Adaptive Reuse",
    description: "Building requires designated substance survey (DSS), structural review, and heritage facade approvals.",
  },
  {
    value: "SYNDICATED_LP_TAX",
    label: "Syndicated LP / GST-HST & LTT Structuring",
    description: "Multiple equity investors requiring LP/bare-trust tax architecture and provincial transfer tax planning.",
  },
];

export const CANADIAN_PROVINCES: { code: string; name: string }[] = [
  { code: "ON", name: "Ontario" },
  { code: "BC", name: "British Columbia" },
  { code: "QC", name: "Quebec" },
  { code: "AB", name: "Alberta" },
  { code: "NS", name: "Nova Scotia" },
  { code: "MB", name: "Manitoba" },
  { code: "SK", name: "Saskatchewan" },
  { code: "NB", name: "New Brunswick" },
  { code: "NL", name: "Newfoundland & Labrador" },
  { code: "PE", name: "Prince Edward Island" },
];

export const PHASE_LABELS: Record<MilestonePhase, string> = {
  FINANCING: "Debt & Financing",
  LEGAL_TITLE: "Legal, Title & Survey",
  VALUATION_TECHNICAL: "Valuation & Technical Diligence",
  ENTITLEMENTS_PLANNING: "Entitlements & Design",
  CLOSING: "Closing & Insurance",
};

export function formatCurrency(amount: number | null | undefined, _currency: string = "CAD", compact = false): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return "—";
  const prefix = "CA$";
  if (compact) {
    if (Math.abs(amount) >= 1_000_000_000) {
      return `${prefix}${(amount / 1_000_000_000).toFixed(2)}B`;
    }
    if (Math.abs(amount) >= 1_000_000) {
      const m = amount / 1_000_000;
      return `${prefix}${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M`;
    }
    if (Math.abs(amount) >= 1_000) {
      const k = amount / 1_000;
      return `${prefix}${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
    }
  }
  return `${prefix}${Math.round(amount).toLocaleString("en-CA")}`;
}

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "TBD";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function daysUntil(date: string | Date): number {
  const target = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diff = target.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
