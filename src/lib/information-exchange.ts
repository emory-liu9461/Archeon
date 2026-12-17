import type { DealType, ServiceCategory } from "./constants";

export type DocumentType =
  | "RENT_ROLL_T12"
  | "CORPORATE_ENTITY"
  | "OWNER_SPONSOR_INFO"
  | "APS_CONTRACT"
  | "LEASES_ESTOPPELS"
  | "OPERATING_BILLS"
  | "SITE_PLANS_SURVEY"
  | "PRIOR_ENVIRONMENTAL"
  | "ENVIRONMENTAL_REPORT"
  | "CAPEX_ENGINEERING"
  | "ZONING_ENTITLEMENTS"
  | "ZONING_APPROVAL_NOTES"
  | "INSURANCE_LOSS_RUNS"
  | "CONSTRUCTION_BUDGET"
  | "QS_COSTING_REPORT"
  | "APPRAISAL_REPORT"
  | "COMMITMENT_LETTER"
  | "TAX_STRUCTURE";

export interface DocumentTypeMeta {
  type: DocumentType;
  label: string;
  shortLabel: string;
  description: string;
  placeholder: string;
  relevantCategories: ServiceCategory[];
  defaultProducerCategory?: ServiceCategory | "PROPERTY_MANAGER" | "PROJECT_OWNER";
}

export const DOCUMENT_TYPE_CATALOG: DocumentTypeMeta[] = [
  {
    type: "RENT_ROLL_T12",
    label: "Rent Roll & T12 Operating Statement",
    shortLabel: "Rent Roll & T12",
    description:
      "Current unit/tenant rent roll, occupancy, WALT, trailing 12-month operating income/expenses, and pro-forma NOI.",
    placeholder:
      "e.g., 148 units · 97.3% occupied · Avg rent CA$2,840/mo · T12 NOI: CA$2.91M",
    relevantCategories: [
      "LENDER",
      "MORTGAGE_BROKER",
      "EQUITY_RAISER",
      "APPRAISER",
      "COMMERCIAL_BROKER",
      "PROPERTY_MANAGER",
      "TAX_ADVISOR",
    ],
    defaultProducerCategory: "PROPERTY_MANAGER",
  },
  {
    type: "LEASES_ESTOPPELS",
    label: "Commercial Leases, Abstracts & Estoppels",
    shortLabel: "Leases & Estoppels",
    description:
      "Executed NNN/gross commercial leases, renewal options, SNDAs, and tenant estoppel certificates uploaded by Owner or Property Manager.",
    placeholder:
      "e.g., 2 investment-grade 3PL tenants · 6.5-yr WALT · Full NNN recoveries + 3.5% annual escalations",
    relevantCategories: [
      "LENDER",
      "MORTGAGE_BROKER",
      "EQUITY_RAISER",
      "LEGAL_COUNSEL",
      "APPRAISER",
      "COMMERCIAL_BROKER",
      "PROPERTY_MANAGER",
      "INSURANCE",
    ],
    defaultProducerCategory: "PROPERTY_MANAGER",
  },
  {
    type: "OPERATING_BILLS",
    label: "Operating Bills, Utilities & Municipal Tax Invoices",
    shortLabel: "Operating Bills",
    description:
      "Property tax bills, hydro/gas/water utility statements, snow/landscaping and maintenance invoices uploaded by Property Manager on behalf of the owner.",
    placeholder:
      "e.g., Q1 2026 Property Tax CA$103K · Hydro/Gas CA$18.4K/mo · CAM recoveries 100% pass-through",
    relevantCategories: [
      "LENDER",
      "APPRAISER",
      "TAX_ADVISOR",
      "COMMERCIAL_BROKER",
      "PROPERTY_MANAGER",
      "ENGINEERING_PCA",
      "ENERGY_CONSULTANT",
      "MEP_ENGINEER",
    ],
    defaultProducerCategory: "PROPERTY_MANAGER",
  },
  {
    type: "ZONING_APPROVAL_NOTES",
    label: "Zoning Approval & Municipal Planning Notes",
    shortLabel: "Zoning Approval Notes",
    description:
      "Official municipal zoning approval, Committee of Adjustment / rezoning notes, permitted FSR/density, and development conditions from the Land Planner.",
    placeholder:
      "e.g., Rezoning approved at 5.4x FSR · 14 storeys · Section 37 / CAC conditions finalized for Lender & Architect",
    relevantCategories: [
      "LENDER",
      "MORTGAGE_BROKER",
      "EQUITY_RAISER",
      "ARCHITECT",
      "LEGAL_COUNSEL",
      "APPRAISER",
      "COST_CONSULTANT",
      "TRAFFIC_CONSULTANT",
      "CIVIL_ENGINEER",
      "STRUCTURAL_ENGINEER",
      "HERITAGE_CONSULTANT",
      "ACOUSTIC_CONSULTANT",
      "GENERAL_CONTRACTOR",
      "PROJECT_MANAGER",
    ],
    defaultProducerCategory: "PLANNER",
  },
  {
    type: "QS_COSTING_REPORT",
    label: "Quantity Surveyor Costing & Construction Report",
    shortLabel: "QS Costing Report",
    description:
      "Independent PQS Class A/B/C construction budget review, cost-to-complete certification, and draw schedule issued for Lender underwriting.",
    placeholder:
      "e.g., Hard costs verified at CA$41.2M (CA$427/SF) · 8.5% contingency sufficient · Recommended for Lender draw approval",
    relevantCategories: [
      "LENDER",
      "MORTGAGE_BROKER",
      "EQUITY_RAISER",
      "ARCHITECT",
      "GENERAL_CONTRACTOR",
      "PROJECT_MANAGER",
      "INSURANCE",
      "APPRAISER",
    ],
    defaultProducerCategory: "COST_CONSULTANT",
  },
  {
    type: "ENVIRONMENTAL_REPORT",
    label: "CSA Phase I / II Environmental Report (ESA)",
    shortLabel: "Environmental Report",
    description:
      "Completed CSA Z768/Z769 Phase I/II Environmental Site Assessment with reliance letter issued directly to the Lender and Legal Counsel.",
    placeholder:
      "e.g., Clean CSA Z768 Phase I ESA · Zero RECs identified · Reliance letter issued to Lender",
    relevantCategories: [
      "LENDER",
      "MORTGAGE_BROKER",
      "LEGAL_COUNSEL",
      "INSURANCE",
      "ENGINEERING_PCA",
      "GEOTECHNICAL",
      "CIVIL_ENGINEER",
      "PROJECT_MANAGER",
    ],
    defaultProducerCategory: "ENVIRONMENTAL",
  },
  {
    type: "APPRAISAL_REPORT",
    label: "AACI Commercial Appraisal & Valuation Report",
    shortLabel: "AACI Appraisal",
    description:
      "CUSPAP-compliant AACI As-Is / As-Complete market valuation report with cap rate comps routed directly to the Lender for LTV sign-off.",
    placeholder:
      "e.g., As-Is Value CA$49.2M (5.92% cap) · Supports 75% LTV CMHC financing · Reliance addressed to Lender",
    relevantCategories: [
      "LENDER",
      "MORTGAGE_BROKER",
      "EQUITY_RAISER",
      "LEGAL_COUNSEL",
      "TAX_ADVISOR",
    ],
    defaultProducerCategory: "APPRAISER",
  },
  {
    type: "COMMITMENT_LETTER",
    label: "Lender Financing Commitment Letter & Term Sheet",
    shortLabel: "Commitment Letter",
    description:
      "Formal financing commitment letter, loan covenants, closing conditions, and funding instructions uploaded by the Lender for Real Estate Counsel, Title, Insurance, and Tax review.",
    placeholder:
      "e.g., Committed CA$34.0M 5-yr fixed @ 5.10% (70% LTV) · Security & insurance conditions ready for Real Estate Lawyer",
    relevantCategories: [
      "LENDER",
      "LEGAL_COUNSEL",
      "TITLE_ESCROW",
      "INSURANCE",
      "TAX_ADVISOR",
      "MORTGAGE_BROKER",
      "EQUITY_RAISER",
      "PROPERTY_MANAGER",
    ],
    defaultProducerCategory: "LENDER",
  },
  {
    type: "CORPORATE_ENTITY",
    label: "Corporate & Borrower Entity Documents",
    shortLabel: "Corporate Docs",
    description:
      "Articles of incorporation, LP/bare-trust agreement, organizational chart, signing authority, and beneficial ownership (KYC).",
    placeholder:
      "e.g., Northbridge King West LP (Ontario LP) · Bare Trustee Corp · Beneficial Ownership Schedule attached",
    relevantCategories: [
      "LENDER",
      "MORTGAGE_BROKER",
      "EQUITY_RAISER",
      "LEGAL_COUNSEL",
      "TITLE_ESCROW",
      "TAX_ADVISOR",
    ],
    defaultProducerCategory: "PROJECT_OWNER",
  },
  {
    type: "OWNER_SPONSOR_INFO",
    label: "Project Owner / Sponsor Profile & Net Worth",
    shortLabel: "Owner Info & PFS",
    description:
      "Sponsor track record, principal bios, statement of net worth / liquidity summary, and guarantor profile for lender credit underwriting.",
    placeholder:
      "e.g., CA$420M Canadian AUM · 14 completed GTA/BC deals · Combined guarantor net worth > CA$85M",
    relevantCategories: [
      "LENDER",
      "MORTGAGE_BROKER",
      "EQUITY_RAISER",
      "LEGAL_COUNSEL",
      "INSURANCE",
    ],
    defaultProducerCategory: "PROJECT_OWNER",
  },
  {
    type: "APS_CONTRACT",
    label: "Executed APS / Land Purchase Agreement",
    shortLabel: "Executed APS",
    description:
      "Signed Agreement of Purchase and Sale (or LOI), deposit schedule, conditional diligence waiver dates, and closing adjustments.",
    placeholder:
      "e.g., Executed APS @ CA$48.5M · 30-day diligence period · Closing in 42 days",
    relevantCategories: [
      "LENDER",
      "MORTGAGE_BROKER",
      "EQUITY_RAISER",
      "LEGAL_COUNSEL",
      "APPRAISER",
      "COMMERCIAL_BROKER",
      "TITLE_ESCROW",
      "TAX_ADVISOR",
      "PROJECT_MANAGER",
    ],
    defaultProducerCategory: "PROJECT_OWNER",
  },
  {
    type: "SITE_PLANS_SURVEY",
    label: "Legal Survey, Site Parcel & Floor Plans",
    shortLabel: "Survey & Plans",
    description:
      "Existing OLS/BCLS Reference Plan, Real Property Report (RPR), architectural floor plates, and registered title easements.",
    placeholder:
      "e.g., 24,200 SF lot · Existing 2019 OLS Reference Plan & CAD floor plates available",
    relevantCategories: [
      "ARCHITECT",
      "PLANNER",
      "SURVEYOR",
      "LEGAL_COUNSEL",
      "TITLE_ESCROW",
      "APPRAISER",
      "COMMERCIAL_BROKER",
      "ENVIRONMENTAL",
      "COST_CONSULTANT",
      "TRAFFIC_CONSULTANT",
      "ENERGY_CONSULTANT",
      "GEOTECHNICAL",
      "STRUCTURAL_ENGINEER",
      "MEP_ENGINEER",
      "CIVIL_ENGINEER",
      "GENERAL_CONTRACTOR",
      "PROJECT_MANAGER",
      "ACOUSTIC_CONSULTANT",
      "HERITAGE_CONSULTANT",
    ],
    defaultProducerCategory: "ARCHITECT",
  },
  {
    type: "ZONING_ENTITLEMENTS",
    label: "Zoning Extract, Official Plan & Entitlement Brief",
    shortLabel: "Zoning & Planning",
    description:
      "Current municipal zoning by-law designation, permitted FSR/height, heritage overlays, and municipal pre-consultation notes.",
    placeholder:
      "e.g., CD-1 Broadway Plan · Target 5.4x FSR · Pre-application staff feedback supportive",
    relevantCategories: [
      "PLANNER",
      "ARCHITECT",
      "LEGAL_COUNSEL",
      "APPRAISER",
      "LENDER",
      "EQUITY_RAISER",
      "COMMERCIAL_BROKER",
      "TRAFFIC_CONSULTANT",
      "CIVIL_ENGINEER",
      "HERITAGE_CONSULTANT",
      "ACOUSTIC_CONSULTANT",
    ],
    defaultProducerCategory: "PLANNER",
  },
  {
    type: "CONSTRUCTION_BUDGET",
    label: "Development Pro-Forma & Hard-Cost Construction Budget",
    shortLabel: "Construction Budget",
    description:
      "Class B/C hard & soft cost budget, CCDC contractor tender summary, CapEx draw schedule, and contingency reserve.",
    placeholder:
      "e.g., CA$41.2M hard costs (CA$427/SF) · 24-month mass-timber schedule · 8% contingency",
    relevantCategories: [
      "LENDER",
      "MORTGAGE_BROKER",
      "EQUITY_RAISER",
      "COST_CONSULTANT",
      "ARCHITECT",
      "APPRAISER",
      "INSURANCE",
      "GENERAL_CONTRACTOR",
      "PROJECT_MANAGER",
      "STRUCTURAL_ENGINEER",
      "MEP_ENGINEER",
      "CIVIL_ENGINEER",
      "GEOTECHNICAL",
      "ENERGY_CONSULTANT",
    ],
    defaultProducerCategory: "COST_CONSULTANT",
  },
  {
    type: "PRIOR_ENVIRONMENTAL",
    label: "Prior Environmental Reports (ESA / RSC / DSS)",
    shortLabel: "Prior ESA / RSC",
    description:
      "Historical Phase I/II ESA reports, provincial Record of Site Condition (RSC) filings, soil logs, and hazardous materials disclosures.",
    placeholder:
      "e.g., 2018 O.Reg. 153/04 RSC filed prior to redevelopment · Zero known tanks or dry-cleaning history",
    relevantCategories: [
      "ENVIRONMENTAL",
      "GEOTECHNICAL",
      "CIVIL_ENGINEER",
      "GENERAL_CONTRACTOR",
      "LENDER",
      "LEGAL_COUNSEL",
      "ENGINEERING_PCA",
    ],
    defaultProducerCategory: "PROJECT_OWNER",
  },
  {
    type: "CAPEX_ENGINEERING",
    label: "Building Systems, Roof/MEP Logs & Utility History",
    shortLabel: "Building & Utility Logs",
    description:
      "Roof warranty, HVAC/elevator service records, 24-month utility consumption (for CMHC energy modelling), and historical CapEx.",
    placeholder:
      "e.g., 2019 TPO roof under 20-yr warranty · 24-mo gas/hydro bills uploaded for CMHC MLI Select audit",
    relevantCategories: [
      "ENGINEERING_PCA",
      "ENERGY_CONSULTANT",
      "STRUCTURAL_ENGINEER",
      "MEP_ENGINEER",
      "ACOUSTIC_CONSULTANT",
      "HERITAGE_CONSULTANT",
      "PROPERTY_MANAGER",
      "COMMERCIAL_BROKER",
      "APPRAISER",
      "INSURANCE",
      "LENDER",
    ],
    defaultProducerCategory: "PROPERTY_MANAGER",
  },
  {
    type: "INSURANCE_LOSS_RUNS",
    label: "Insurance Schedule, Construction Class & Loss Runs",
    shortLabel: "Insurance & Loss Runs",
    description:
      "Current property coverage schedule, building construction class (concrete/steel/mass timber), sprinkler specs, and 5-year claims history.",
    placeholder:
      "e.g., Concrete & brick mid-rise · Full NFPA 13 sprinklers · Zero claims in past 5 years",
    relevantCategories: [
      "INSURANCE",
      "LENDER",
      "MORTGAGE_BROKER",
      "PROPERTY_MANAGER",
      "GENERAL_CONTRACTOR",
      "PROJECT_MANAGER",
    ],
    defaultProducerCategory: "PROPERTY_MANAGER",
  },
  {
    type: "TAX_STRUCTURE",
    label: "Property Tax Bills, GST/HST & Ownership Tax Memo",
    shortLabel: "Tax & Assessment",
    description:
      "Current municipal property tax assessments, GST/HST registration status, and LP/investor tax residency breakdown.",
    placeholder:
      "e.g., 2026 Municipal Tax Bill: CA$412,000 · 100% Canadian resident LP investors · Commercial GST/HST registered",
    relevantCategories: [
      "TAX_ADVISOR",
      "EQUITY_RAISER",
      "LEGAL_COUNSEL",
      "APPRAISER",
      "COMMERCIAL_BROKER",
      "LENDER",
    ],
    defaultProducerCategory: "PROPERTY_MANAGER",
  },
];

export const DOCUMENT_TYPE_MAP = Object.fromEntries(
  DOCUMENT_TYPE_CATALOG.map((d) => [d.type, d])
) as Record<DocumentType, DocumentTypeMeta>;

export type SuggestedDocShareState = "SHARED" | "REQUESTED" | "RESTRICTED" | "MISSING";

export interface SuggestedDocChecklistItem {
  meta: DocumentTypeMeta;
  state: SuggestedDocShareState;
  docId?: string;
  docTitle?: string;
  fileName?: string | null;
  accessScope?: string;
  reasonHint: string;
}

export const SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES: Partial<
  Record<DocumentType, ServiceCategory>
> = {
  ZONING_APPROVAL_NOTES: "PLANNER",
  QS_COSTING_REPORT: "COST_CONSULTANT",
  ENVIRONMENTAL_REPORT: "ENVIRONMENTAL",
  APPRAISAL_REPORT: "APPRAISER",
  COMMITMENT_LETTER: "LENDER",
};

export function isServiceProviderUploadDoc(docType: string): boolean {
  return Boolean(
    SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES[docType as DocumentType]
  );
}

const SPECIALIST_OUTPUT_DOC_TYPES = SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES;

const DEVELOPMENT_ONLY_DOC_TYPES = new Set<DocumentType>([
  "CONSTRUCTION_BUDGET",
  "QS_COSTING_REPORT",
  "ZONING_APPROVAL_NOTES",
]);

const STABILIZED_ONLY_DOC_TYPES = new Set<DocumentType>([
  "RENT_ROLL_T12",
  "LEASES_ESTOPPELS",
  "OPERATING_BILLS",
]);

/**
 * Returns the canonical list of suggested document packages a Project Owner
 * should share with a given service provider discipline, optionally tailored
 * to the project's dealType so stabilized acquisitions aren't asked for
 * ground-up construction budgets and raw land developments aren't asked for
 * in-place rent rolls.
 */
export function getSuggestedDocumentTypesForCategory(
  category: ServiceCategory,
  dealType?: DealType | string
): DocumentTypeMeta[] {
  const base = DOCUMENT_TYPE_CATALOG.filter(
    (d) =>
      d.relevantCategories.includes(category) &&
      SPECIALIST_OUTPUT_DOC_TYPES[d.type] !== category
  );

  if (!dealType) return base;

  const filtered = base.filter((d) => {
    if (
      dealType === "GROUND_UP_DEVELOPMENT" &&
      STABILIZED_ONLY_DOC_TYPES.has(d.type)
    ) {
      return false;
    }
    if (
      (dealType === "ACQUISITION" ||
        dealType === "REFINANCE" ||
        dealType === "DISPOSITION") &&
      DEVELOPMENT_ONLY_DOC_TYPES.has(d.type)
    ) {
      return false;
    }
    return true;
  });

  // Always fall back to base if deal-type filtering removed every document for a dev-specific role
  return filtered.length > 0 ? filtered : base;
}

/**
 * Computes live readiness & sharing state for each suggested document
 * for a given service provider category against a project's current Data Room.
 */
export function getProviderFileChecklist(
  category: ServiceCategory,
  documents: {
    id: string;
    docType: string;
    title: string;
    status: string;
    fileName?: string | null;
    relevantCategories: string;
    autoRoutedTo?: string | null;
    shareWithInvited: boolean;
    accessScope?: string | null;
  }[],
  defaultFileAccess = "DISCIPLINE_SCOPED",
  dealType?: DealType | string
): SuggestedDocChecklistItem[] {
  const suggestedMetas = getSuggestedDocumentTypesForCategory(category, dealType);

  const parseList = (raw?: string | null): string[] => {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  };

  return suggestedMetas.map((meta) => {
    // Prefer a PROVIDED/VERIFIED doc of this type if multiple exist
    const matchingDocs = documents.filter((d) => d.docType === meta.type);
    const bestDoc =
      matchingDocs.find((d) => d.status === "VERIFIED") ??
      matchingDocs.find((d) => d.status === "PROVIDED") ??
      matchingDocs[0];

    if (!bestDoc) {
      return {
        meta,
        state: "MISSING",
        reasonHint: "Not in Data Room yet",
      };
    }

    const scope = bestDoc.accessScope || defaultFileAccess;
    const relCats = parseList(bestDoc.relevantCategories);
    const routedCats = parseList(bestDoc.autoRoutedTo);
    const isVisibleToCategory =
      scope === "OWNER_AND_PM"
        ? category === "PROPERTY_MANAGER"
        : bestDoc.shareWithInvited &&
          scope !== "OWNER_ONLY" &&
          (scope === "ALL_PARTIES" ||
            relCats.includes(category) ||
            routedCats.includes(category));

    if (bestDoc.status === "REQUESTED") {
      return {
        meta,
        state: "REQUESTED",
        docId: bestDoc.id,
        docTitle: bestDoc.title,
        fileName: bestDoc.fileName,
        accessScope: scope,
        reasonHint: "Placeholder created — upload file or details",
      };
    }

    if (!isVisibleToCategory) {
      return {
        meta,
        state: "RESTRICTED",
        docId: bestDoc.id,
        docTitle: bestDoc.title,
        fileName: bestDoc.fileName,
        accessScope: scope,
        reasonHint:
          scope === "OWNER_ONLY"
            ? "Private to Owner"
            : scope === "OWNER_AND_PM"
              ? "Owner & PM only"
              : "Not yet shared with this role",
      };
    }

    return {
      meta,
      state: "SHARED",
      docId: bestDoc.id,
      docTitle: bestDoc.title,
      fileName: bestDoc.fileName,
      accessScope: scope,
      reasonHint: bestDoc.fileName ? `Shared (${bestDoc.fileName})` : "Shared with this role",
    };
  });
}

/**
 * Generates the default Information Exchange checklist for a newly created project
 * based on deal type so the Project Owner knows exactly what info to provide.
 */
export function generateDefaultProjectDocuments(input: {
  dealType: DealType;
  projectName: string;
  sponsorName: string;
  sponsorContact: string;
  purchasePrice: number;
  squareFeet: number;
  city: string;
  region: string;
  zoningCode?: string | null;
}): {
  docType: DocumentType;
  title: string;
  status: "REQUESTED" | "PROVIDED" | "VERIFIED";
  summaryData: string;
  relevantCategories: string;
  shareWithInvited: boolean;
}[] {
  const { dealType, sponsorName, sponsorContact, purchasePrice, squareFeet, city, region, zoningCode } =
    input;
  const priceM = `CA$${(purchasePrice / 1_000_000).toFixed(1)}M`;

  const docs: {
    docType: DocumentType;
    title: string;
    status: "REQUESTED" | "PROVIDED" | "VERIFIED";
    summaryData: string;
    relevantCategories: string;
    shareWithInvited: boolean;
  }[] = [
    {
      docType: "OWNER_SPONSOR_INFO",
      title: "Sponsor / Project Owner Profile & Guarantor Summary",
      status: "PROVIDED",
      summaryData: `${sponsorName} (Lead: ${sponsorContact}). Active Canadian commercial real estate sponsor executing ${priceM} mandate in ${city}, ${region}. Net worth statement and track record available upon NDA / RFP connection.`,
      relevantCategories: JSON.stringify(DOCUMENT_TYPE_MAP.OWNER_SPONSOR_INFO.relevantCategories),
      shareWithInvited: true,
    },
    {
      docType: "CORPORATE_ENTITY",
      title: "Borrower Corporate / LP Structure & KYC Package",
      status: "REQUESTED",
      summaryData: `Pending upload: Articles of Incorporation, ${region} LP / Bare Trust Agreement, organizational chart, and beneficial ownership declarations.`,
      relevantCategories: JSON.stringify(DOCUMENT_TYPE_MAP.CORPORATE_ENTITY.relevantCategories),
      shareWithInvited: true,
    },
    {
      docType: "APS_CONTRACT",
      title: dealType === "REFINANCE" ? "Existing Mortgage Statement & Payout Terms" : "Executed APS / Purchase Agreement",
      status: "PROVIDED",
      summaryData: `${priceM} transaction in ${city}, ${region} (${squareFeet.toLocaleString("en-CA")} SF). Key closing dates and conditional diligence milestones active in Deal Room.`,
      relevantCategories: JSON.stringify(DOCUMENT_TYPE_MAP.APS_CONTRACT.relevantCategories),
      shareWithInvited: true,
    },
    {
      docType: "SITE_PLANS_SURVEY",
      title: "Site Survey, Parcel Boundaries & Building Plans",
      status: "PROVIDED",
      summaryData: `${squareFeet.toLocaleString("en-CA")} SF GFA envelope in ${city}, ${region}.${zoningCode ? ` Zoning: ${zoningCode}.` : ""} Reference survey and floor plans ready for technical review.`,
      relevantCategories: JSON.stringify(DOCUMENT_TYPE_MAP.SITE_PLANS_SURVEY.relevantCategories),
      shareWithInvited: true,
    },
    {
      docType: "INSURANCE_LOSS_RUNS",
      title: "Property / Construction Insurance Specs & Loss History",
      status: "REQUESTED",
      summaryData: "Pending upload: Building construction class, sprinkler specs, replacement cost estimate, and 5-year loss runs.",
      relevantCategories: JSON.stringify(DOCUMENT_TYPE_MAP.INSURANCE_LOSS_RUNS.relevantCategories),
      shareWithInvited: true,
    },
  ];

  if (dealType === "GROUND_UP_DEVELOPMENT") {
    docs.push(
      {
        docType: "ZONING_ENTITLEMENTS",
        title: "Zoning By-Law Extract & Municipal Pre-Consultation Memo",
        status: "PROVIDED",
        summaryData: `${zoningCode || "Target mixed-use/commercial zoning"} in ${city}, ${region}. Targeting ${squareFeet.toLocaleString("en-CA")} SF proposed GFA.`,
        relevantCategories: JSON.stringify(DOCUMENT_TYPE_MAP.ZONING_ENTITLEMENTS.relevantCategories),
        shareWithInvited: true,
      },
      {
        docType: "CONSTRUCTION_BUDGET",
        title: "Development Pro-Forma & Hard-Cost Budget",
        status: "REQUESTED",
        summaryData: `Pending upload: Class B/C hard-cost breakdown, soft-cost schedule, and CCDC procurement timeline for ${priceM} total project cost.`,
        relevantCategories: JSON.stringify(DOCUMENT_TYPE_MAP.CONSTRUCTION_BUDGET.relevantCategories),
        shareWithInvited: true,
      },
      {
        docType: "PRIOR_ENVIRONMENTAL",
        title: "Historical Environmental & Geotechnical Archive",
        status: "REQUESTED",
        summaryData: "Pending upload: Any prior Phase I/II ESA reports, soil borehole logs, or provincial RSC records.",
        relevantCategories: JSON.stringify(DOCUMENT_TYPE_MAP.PRIOR_ENVIRONMENTAL.relevantCategories),
        shareWithInvited: true,
      }
    );
  } else {
    docs.push(
      {
        docType: "RENT_ROLL_T12",
        title: "Current Rent Roll & Trailing 12-Month (T12) Operating Statement",
        status: "REQUESTED",
        summaryData: "Pending upload: Current tenant rent roll, occupancy summary, T12 revenue/expenses, and stabilized NOI underwriting.",
        relevantCategories: JSON.stringify(DOCUMENT_TYPE_MAP.RENT_ROLL_T12.relevantCategories),
        shareWithInvited: true,
      },
      {
        docType: "LEASES_ESTOPPELS",
        title: "Commercial Leases & Tenant Estoppel Package",
        status: "REQUESTED",
        summaryData: "Pending upload: Executed commercial leases, rent escalation schedules, and tenant estoppel drafts.",
        relevantCategories: JSON.stringify(DOCUMENT_TYPE_MAP.LEASES_ESTOPPELS.relevantCategories),
        shareWithInvited: true,
      },
      {
        docType: "CAPEX_ENGINEERING",
        title: "Building Systems, Roof Warranty & 24-Mo Utility History",
        status: "REQUESTED",
        summaryData: "Pending upload: Roof/HVAC service records, historical CapEx, and utility bills for PCA / CMHC energy modelling.",
        relevantCategories: JSON.stringify(DOCUMENT_TYPE_MAP.CAPEX_ENGINEERING.relevantCategories),
        shareWithInvited: true,
      },
      {
        docType: "PRIOR_ENVIRONMENTAL",
        title: "Prior Phase I ESA / Environmental Disclosures",
        status: "REQUESTED",
        summaryData: "Pending upload: Existing Phase I ESA reports, RSC filings, or site environmental history.",
        relevantCategories: JSON.stringify(DOCUMENT_TYPE_MAP.PRIOR_ENVIRONMENTAL.relevantCategories),
        shareWithInvited: true,
      }
    );
  }

  return docs;
}

export interface ProviderChecklistCustomItem {
  id: string;
  title: string;
  notes?: string;
  owner: "PROJECT_OWNER" | "SERVICE_PROVIDER";
  docId?: string | null;
}

export interface ProviderRequestedChecklist {
  /** Standard catalog docTypes checked as NEEDED by the service provider */
  neededDocTypes: DocumentType[];
  /** Standard catalog docTypes explicitly unchecked as NOT NEEDED by the service provider */
  notNeededDocTypes: DocumentType[];
  /** Custom items added by the service provider beyond the suggested catalog */
  customItems: ProviderChecklistCustomItem[];
  /** Optional cover note sent alongside the checklist */
  note?: string;
  sentByFirm: string;
  sentByContact?: string;
  sentAt: string;
}

export function parseProviderRequestedChecklist(
  raw: string | null | undefined
): ProviderRequestedChecklist | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return {
      neededDocTypes: Array.isArray(parsed.neededDocTypes)
        ? parsed.neededDocTypes.filter((t: unknown): t is DocumentType =>
            typeof t === "string" && Boolean(DOCUMENT_TYPE_MAP[t as DocumentType])
          )
        : [],
      notNeededDocTypes: Array.isArray(parsed.notNeededDocTypes)
        ? parsed.notNeededDocTypes.filter((t: unknown): t is DocumentType =>
            typeof t === "string" && Boolean(DOCUMENT_TYPE_MAP[t as DocumentType])
          )
        : [],
      customItems: Array.isArray(parsed.customItems)
        ? parsed.customItems
            .filter(
              (c: unknown): c is ProviderChecklistCustomItem =>
                Boolean(c) && typeof c === "object" && typeof (c as { title?: unknown }).title === "string"
            )
            .map((c: ProviderChecklistCustomItem) => ({
              id: String(c.id || `custom-${Math.random().toString(36).slice(2, 8)}`),
              title: String(c.title).trim(),
              notes: c.notes ? String(c.notes).trim() : undefined,
              owner: c.owner === "SERVICE_PROVIDER" ? "SERVICE_PROVIDER" : "PROJECT_OWNER",
              docId: c.docId ? String(c.docId) : null,
            }))
            .filter((c: ProviderChecklistCustomItem) => c.title.length > 0)
        : [],
      note: typeof parsed.note === "string" && parsed.note.trim() ? parsed.note.trim() : undefined,
      sentByFirm: typeof parsed.sentByFirm === "string" ? parsed.sentByFirm : "Service Provider",
      sentByContact:
        typeof parsed.sentByContact === "string" && parsed.sentByContact.trim()
          ? parsed.sentByContact.trim()
          : undefined,
      sentAt: typeof parsed.sentAt === "string" ? parsed.sentAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

