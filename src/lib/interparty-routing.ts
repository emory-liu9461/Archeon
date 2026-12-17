import { SERVICE_CATEGORIES, parseJsonArray, type ServiceCategory } from "./constants";
import type { DocumentType } from "./information-exchange";

export type PartyVisibilityMode = "CONNECTED" | "PM_MEDIATED" | "BLIND";
export type DocumentAccessScope = "OWNER_ONLY" | "OWNER_AND_PM" | "DISCIPLINE_SCOPED" | "ALL_PARTIES";

export interface InterPartyRoutingRule {
  id: string;
  triggerLabel: string;
  docTypes: DocumentType[];
  sourceLabel: string;
  sourceCategory: ServiceCategory | "PROPERTY_MANAGER";
  targetCategories: ServiceCategory[];
  rationale: string;
}

/**
 * Canonical Canadian CRE inter-party automatic routing matrix.
 * When a specialist posts a deliverable or the Property Manager uploads leases/bills,
 * Archeon automatically shares and notifies downstream parties (when permitted by Owner governance).
 */
export const INTERPARTY_ROUTING_RULES: InterPartyRoutingRule[] = [
  {
    id: "zoning-to-lender-architect",
    triggerLabel: "Zoning Approval & Planning Notes",
    docTypes: ["ZONING_APPROVAL_NOTES", "ZONING_ENTITLEMENTS"],
    sourceLabel: "Land Use Planner",
    sourceCategory: "PLANNER",
    targetCategories: ["LENDER", "ARCHITECT"],
    rationale:
      "When zoning is approved or updated, notes go straight to the Lender (underwriting condition) and Architect (envelope & FSR sign-off).",
  },
  {
    id: "qs-costing-to-lender",
    triggerLabel: "Quantity Surveyor Costing Report",
    docTypes: ["QS_COSTING_REPORT", "CONSTRUCTION_BUDGET"],
    sourceLabel: "Quantity Surveyor",
    sourceCategory: "COST_CONSULTANT",
    targetCategories: ["LENDER", "ARCHITECT"],
    rationale:
      "Independent PQS costing and budget certifications route directly to the Lender for construction draw / loan sizing approval.",
  },
  {
    id: "esa-to-lender",
    triggerLabel: "Phase I / II Environmental Report",
    docTypes: ["ENVIRONMENTAL_REPORT", "PRIOR_ENVIRONMENTAL"],
    sourceLabel: "Environmental Consultant",
    sourceCategory: "ENVIRONMENTAL",
    targetCategories: ["LENDER", "LEGAL_COUNSEL"],
    rationale:
      "Posted CSA Phase I/II ESA reports and reliance letters route automatically to the Lender and Legal Counsel to clear environmental conditions.",
  },
  {
    id: "appraisal-to-lender",
    triggerLabel: "AACI Commercial Appraisal",
    docTypes: ["APPRAISAL_REPORT"],
    sourceLabel: "AACI Appraiser",
    sourceCategory: "APPRAISER",
    targetCategories: ["LENDER"],
    rationale:
      "CUSPAP-compliant AACI valuations route straight to the Lender to finalize LTV, debt yield, and CMHC/conventional commitment.",
  },
  {
    id: "commitment-letter-to-lawyer-team",
    triggerLabel: "Lender Commitment Letter & Term Sheet",
    docTypes: ["COMMITMENT_LETTER"],
    sourceLabel: "Commercial Lender",
    sourceCategory: "LENDER",
    targetCategories: ["LEGAL_COUNSEL", "TITLE_ESCROW", "INSURANCE", "TAX_ADVISOR"],
    rationale:
      "Financing commitment letters and funding conditions uploaded by the Lender route directly to Real Estate Counsel, Title, Insurance, and Tax teams to draft security and clear closing conditions.",
  },
  {
    id: "pm-leases-bills-to-team",
    triggerLabel: "Leases, Rent Rolls & Operating Bills",
    docTypes: ["LEASES_ESTOPPELS", "OPERATING_BILLS", "RENT_ROLL_T12"],
    sourceLabel: "Property Manager",
    sourceCategory: "PROPERTY_MANAGER",
    targetCategories: ["LENDER", "APPRAISER", "TAX_ADVISOR", "LEGAL_COUNSEL"],
    rationale:
      "Leases and operating bills uploaded by the Property Manager on behalf of the owner feed NOI verification for Lender, Appraiser, and Tax.",
  },
  {
    id: "architect-plans-to-qs-planner",
    triggerLabel: "Architectural Site Plans & Floor Plates",
    docTypes: ["SITE_PLANS_SURVEY"],
    sourceLabel: "Architect",
    sourceCategory: "ARCHITECT",
    targetCategories: ["COST_CONSULTANT", "PLANNER", "LENDER"],
    rationale:
      "Updated floor plates and site plans route to the Quantity Surveyor for costing and Planner for municipal submission alignment.",
  },
];

export const PARTY_VISIBILITY_OPTIONS: {
  value: PartyVisibilityMode;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    value: "CONNECTED",
    label: "Connected Deal Network",
    shortLabel: "Connected",
    description:
      "Related service providers see each other's firm names and contacts, can request items from each other, and receive auto-routed deliverables.",
  },
  {
    value: "PM_MEDIATED",
    label: "Property Manager Mediated",
    shortLabel: "PM-Mediated",
    description:
      "Owner and Property Manager see all parties; individual service providers only see the Owner & Property Manager and route requests through the PM.",
  },
  {
    value: "BLIND",
    label: "Private / Blind Roster",
    shortLabel: "Private / Blind",
    description:
      "Service providers do not know who the other parties on the project are. Every file share and request is mediated privately by the Owner.",
  },
];

export const FILE_ACCESS_SCOPE_OPTIONS: {
  value: DocumentAccessScope;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    value: "OWNER_ONLY",
    label: "Owner Only (Private)",
    shortLabel: "Owner Only",
    description: "Visible strictly to the Property Owner.",
  },
  {
    value: "OWNER_AND_PM",
    label: "Owner & Property Manager",
    shortLabel: "Owner & PM",
    description: "Visible to Owner and assigned Property Manager only — hidden from external providers.",
  },
  {
    value: "DISCIPLINE_SCOPED",
    label: "Selected Disciplines Only",
    shortLabel: "Selected Disciplines",
    description: "Shared only with the specific service categories checked on this file.",
  },
  {
    value: "ALL_PARTIES",
    label: "All Connected Parties",
    shortLabel: "All Parties",
    description: "Visible to every invited or awarded party on this project.",
  },
];

/**
 * Given a document type and optional producer category, returns the automatic
 * downstream ServiceCategories that should receive this deliverable.
 */
export function getAutoRoutedCategories(
  docType: string,
  sourceCategory?: string | null
): ServiceCategory[] {
  const matchedRule = INTERPARTY_ROUTING_RULES.find((rule) =>
    rule.docTypes.includes(docType as DocumentType)
  );
  if (!matchedRule) return [];
  return matchedRule.targetCategories.filter((cat) => cat !== sourceCategory);
}

/**
 * Determines if a given provider category is allowed to view a document
 * under the Owner's per-document file permissions and project settings.
 */
export function canProviderViewDocument(
  doc: {
    shareWithInvited: boolean;
    accessScope?: string | null;
    relevantCategories: string;
    autoRoutedTo?: string | null;
    sourceCategory?: string | null;
  },
  providerCategories: string[],
  projectDefaultAccess?: string | null
): boolean {
  const scope = (doc.accessScope || projectDefaultAccess || "DISCIPLINE_SCOPED") as DocumentAccessScope;
  if (!doc.shareWithInvited) return false;
  if (scope === "OWNER_ONLY" || scope === "OWNER_AND_PM") return false;
  if (scope === "ALL_PARTIES") return true;

  // Producer can always see their own uploaded deliverable
  if (doc.sourceCategory && providerCategories.includes(doc.sourceCategory)) {
    return true;
  }

  const relevant = parseJsonArray(doc.relevantCategories);
  const autoRouted = parseJsonArray(doc.autoRoutedTo);
  const allowed = new Set([...relevant, ...autoRouted]);
  return providerCategories.some((cat) => allowed.has(cat));
}

/**
 * Returns the primary deliverable DocumentType a given provider discipline typically posts.
 */
export function getPrimaryDeliverableForCategory(category: string): {
  docType: DocumentType;
  label: string;
  autoRoutesTo: ServiceCategory[];
} {
  switch (category) {
    case "LENDER":
      return {
        docType: "COMMITMENT_LETTER",
        label: "Financing Commitment Letter & Term Sheet",
        autoRoutesTo: ["LEGAL_COUNSEL", "TITLE_ESCROW", "INSURANCE", "TAX_ADVISOR"],
      };
    case "PLANNER":
      return {
        docType: "ZONING_APPROVAL_NOTES",
        label: "Zoning Approval & Planning Notes",
        autoRoutesTo: ["LENDER", "ARCHITECT"],
      };
    case "COST_CONSULTANT":
      return {
        docType: "QS_COSTING_REPORT",
        label: "Quantity Surveyor Costing Report",
        autoRoutesTo: ["LENDER", "ARCHITECT"],
      };
    case "ENVIRONMENTAL":
      return {
        docType: "ENVIRONMENTAL_REPORT",
        label: "CSA Phase I / II Environmental Report",
        autoRoutesTo: ["LENDER", "LEGAL_COUNSEL"],
      };
    case "APPRAISER":
      return {
        docType: "APPRAISAL_REPORT",
        label: "AACI Commercial Appraisal Report",
        autoRoutesTo: ["LENDER"],
      };
    case "ARCHITECT":
      return {
        docType: "SITE_PLANS_SURVEY",
        label: "Architectural Drawings & Site Plan",
        autoRoutesTo: ["COST_CONSULTANT", "PLANNER", "LENDER"],
      };
    case "ENGINEERING_PCA":
      return {
        docType: "CAPEX_ENGINEERING",
        label: "PCA / Building Condition Report",
        autoRoutesTo: ["LENDER", "INSURANCE"],
      };
    case "INSURANCE":
      return {
        docType: "INSURANCE_LOSS_RUNS",
        label: "Insurance Binder & Coverage Certificate",
        autoRoutesTo: ["LENDER", "LEGAL_COUNSEL"],
      };
    case "TAX_ADVISOR":
      return {
        docType: "TAX_STRUCTURE",
        label: "Tax & GST/HST Structuring Memo",
        autoRoutesTo: ["LENDER", "LEGAL_COUNSEL"],
      };
    case "LEGAL_COUNSEL":
      return {
        docType: "CORPORATE_ENTITY",
        label: "Title Opinion & Closing Requisitions",
        autoRoutesTo: ["LENDER", "TITLE_ESCROW"],
      };
    case "ENERGY_CONSULTANT":
      return {
        docType: "CAPEX_ENGINEERING",
        label: "Energy Model & CMHC / Green Building Report",
        autoRoutesTo: ["LENDER", "ARCHITECT", "ENGINEERING_PCA"],
      };
    case "TRAFFIC_CONSULTANT":
      return {
        docType: "ZONING_APPROVAL_NOTES",
        label: "Traffic Impact & Parking Justification Study",
        autoRoutesTo: ["PLANNER", "ARCHITECT", "LENDER"],
      };
    case "GEOTECHNICAL":
    case "CIVIL_ENGINEER":
    case "STRUCTURAL_ENGINEER":
    case "MEP_ENGINEER":
      return {
        docType: "SITE_PLANS_SURVEY",
        label: "Technical Engineering Report & Drawings",
        autoRoutesTo: ["ARCHITECT", "COST_CONSULTANT", "GENERAL_CONTRACTOR", "LENDER"],
      };
    case "COMMERCIAL_BROKER":
      return {
        docType: "LEASES_ESTOPPELS",
        label: "Leasing Update / Market Rent & BOV Package",
        autoRoutesTo: ["LENDER", "APPRAISER", "LEGAL_COUNSEL"],
      };
    case "MORTGAGE_BROKER":
      return {
        docType: "RENT_ROLL_T12",
        label: "Underwriting Package & Lender Term Summary",
        autoRoutesTo: ["LENDER", "APPRAISER", "LEGAL_COUNSEL"],
      };
    case "EQUITY_RAISER":
      return {
        docType: "OWNER_SPONSOR_INFO",
        label: "JV Equity Term Sheet & LP Capital Commitment",
        autoRoutesTo: ["LENDER", "LEGAL_COUNSEL", "TAX_ADVISOR"],
      };
    case "HERITAGE_CONSULTANT":
    case "ACOUSTIC_CONSULTANT":
      return {
        docType: "ZONING_APPROVAL_NOTES",
        label: "Specialist Municipal Compliance Study",
        autoRoutesTo: ["PLANNER", "ARCHITECT", "LENDER"],
      };
    default:
      return {
        docType: "RENT_ROLL_T12",
        label: "Project Deliverable / Update",
        autoRoutesTo: ["LENDER"],
      };
  }
}

export function formatCategoryNames(categories: string[]): string {
  return categories
    .map((c) => SERVICE_CATEGORIES[c as ServiceCategory]?.shortLabel ?? c)
    .join(", ");
}
