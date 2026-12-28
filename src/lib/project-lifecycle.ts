export type ProjectDefinitionType =
  | "NEW_BUILD_DEVELOPMENT"
  | "EXISTING_VALUE_ADD"
  | "EXISTING_STABILIZED";

export type ClosingPhase = "PRE_CLOSE" | "POST_CLOSE";

export interface ProjectClassification {
  projectType: ProjectDefinitionType;
  shortBadge: string;
  fullLabel: string;
  assetBasis: string;
  summary: string;
  isExistingBuilding: boolean;
  isNewBuildLand: boolean;
  closingPhase: ClosingPhase;
  closingBadge: string;
}

/**
 * Unambiguously classifies a Canadian CRE project:
 *  - Ground-Up Development = New build on land (not an existing building)
 *  - Value-Add = Existing building undergoing CapEx, repositioning, or adaptive reuse
 *  - Stabilized / Existing = Existing income-producing building (acquisition / refinance / operations)
 */
export function classifyProject(project: {
  dealType?: string | null;
  propertyCategory?: string | null;
  status?: string | null;
  closingPhase?: string | null;
}): ProjectClassification {
  const closingPhase: ClosingPhase =
    project.closingPhase === "POST_CLOSE" || project.status === "CLOSED"
      ? "POST_CLOSE"
      : "PRE_CLOSE";
  const closingBadge = closingPhase === "POST_CLOSE" ? "Post-Close" : "Pre-Close";

  if (
    project.dealType === "GROUND_UP_DEVELOPMENT" ||
    project.propertyCategory === "LAND_FOR_DEVELOPMENT"
  ) {
    return {
      projectType: "NEW_BUILD_DEVELOPMENT",
      shortBadge: "New Build · Land Development",
      fullLabel: "Ground-Up Development (New Build with Land)",
      assetBasis: "Land + New Construction",
      summary:
        "New building developed from land — covers land acquisition, zoning/entitlements, site plan & building permits, construction financing, PQS draws, and occupancy handover.",
      isExistingBuilding: false,
      isNewBuildLand: true,
      closingPhase,
      closingBadge,
    };
  }

  if (
    project.dealType === "VALUE_ADD_REHAB" ||
    project.propertyCategory === "VALUE_ADD_CONVERSION"
  ) {
    return {
      projectType: "EXISTING_VALUE_ADD",
      shortBadge: "Existing Building · Value-Add",
      fullLabel: "Value-Add / Repositioning (Existing Building)",
      assetBasis: "Existing Building + CapEx Repositioning",
      summary:
        "Existing building undergoing major CapEx, adaptive reuse, or lease-up repositioning — combines existing tenant/building operations with renovation & take-out financing.",
      isExistingBuilding: true,
      isNewBuildLand: false,
      closingPhase,
      closingBadge,
    };
  }

  return {
    projectType: "EXISTING_STABILIZED",
    shortBadge: "Existing Building · Stabilized",
    fullLabel: "Existing Commercial Building (Stabilized)",
    assetBasis: "Existing Income-Producing Building",
    summary:
      "Existing operating building with in-place leases and operating expenses — focuses on acquisition/refinance diligence pre-close and Property Management operations post-close.",
    isExistingBuilding: true,
    isNewBuildLand: false,
    closingPhase,
    closingBadge,
  };
}

export interface LifecycleTemplateStep {
  stage: ClosingPhase;
  title: string;
  category: string;
  ownerRole: string;
  notes: string;
}

export const LIFECYCLE_TEMPLATES: Record<
  ProjectDefinitionType,
  Record<ClosingPhase, LifecycleTemplateStep[]>
> = {
  NEW_BUILD_DEVELOPMENT: {
    PRE_CLOSE: [
      {
        stage: "PRE_CLOSE",
        title: "Executed Land APS / Option Agreement & Deposit Verification",
        category: "LEGAL",
        ownerRole: "LEGAL_COUNSEL",
        notes: "Confirm conditional due diligence period, extension rights, and municipal sign-off clauses.",
      },
      {
        stage: "PRE_CLOSE",
        title: "Topographic / Legal Survey (OLS / BCLS) & Geotechnical Boreholes",
        category: "DILIGENCE",
        ownerRole: "DEVELOPMENT_MANAGER",
        notes: "Verify lot area, easements, bedrock/water table, and excavation shoring feasibility prior to land closing.",
      },
      {
        stage: "PRE_CLOSE",
        title: "CSA Z768 Phase I / II ESA & Record of Site Condition (RSC) Review",
        category: "DILIGENCE",
        ownerRole: "DEVELOPMENT_MANAGER",
        notes: "Confirm environmental remediation budget and lender acceptability before waiving land conditions.",
      },
      {
        stage: "PRE_CLOSE",
        title: "Zoning / FSR Yield Feasibility & Preliminary Pro Forma Sign-Off",
        category: "DEVELOPMENT",
        ownerRole: "PROJECT_OWNER",
        notes: "Validate buildable GFA, unit mix, and land basis per buildable SF.",
      },
      {
        stage: "PRE_CLOSE",
        title: "Land Financing / JV Equity Closing & Title Registration",
        category: "FINANCING",
        ownerRole: "LENDER",
        notes: "Close land acquisition funding, register title insurance, and transfer land ownership.",
      },
    ],
    POST_CLOSE: [
      {
        stage: "POST_CLOSE",
        title: "Development Manager Mobilization & Design Team Kick-Off",
        category: "DEVELOPMENT",
        ownerRole: "DEVELOPMENT_MANAGER",
        notes: "Onboard Architect, Planner, Civil, Structural, MEP, and PQS under the 6-phase development schedule.",
      },
      {
        stage: "POST_CLOSE",
        title: "Official Plan / Zoning Amendment (OPA/ZBA) & Municipal Approvals",
        category: "DEVELOPMENT",
        ownerRole: "DEVELOPMENT_MANAGER",
        notes: "Advance rezoning application, Urban Design Panel, and municipal planning clearances.",
      },
      {
        stage: "POST_CLOSE",
        title: "Site Plan Approval (SPA/DP) & Full Building Permit Issuance",
        category: "DEVELOPMENT",
        ownerRole: "DEVELOPMENT_MANAGER",
        notes: "Clear Notice of Approval Conditions (NOAC), pay Development Charges, and secure Full BP.",
      },
      {
        stage: "POST_CLOSE",
        title: "Construction Loan Closing, CCDC GC Award & Monthly PQS Draws",
        category: "FINANCING",
        ownerRole: "LENDER",
        notes: "Fund construction advances with 10% Construction Act statutory holdback and PQS certifications.",
      },
      {
        stage: "POST_CLOSE",
        title: "Occupancy Permit, Substantial Performance & Handover to Property Management",
        category: "OPERATIONS",
        ownerRole: "PROPERTY_MANAGER",
        notes: "Deliver as-builts, O&M manuals, warranties, and pre-leased rent roll to Property Management.",
      },
    ],
  },

  EXISTING_VALUE_ADD: {
    PRE_CLOSE: [
      {
        stage: "PRE_CLOSE",
        title: "Executed Existing-Building APS, Rent Roll & Tenant Estoppel Audit",
        category: "LEGAL",
        ownerRole: "LEGAL_COUNSEL",
        notes: "Review existing leases, demolition/relocation clauses, and tenant estoppel certificates.",
      },
      {
        stage: "PRE_CLOSE",
        title: "ASTM E2018 PCA, Designated Substance Survey (DSS) & Phase I ESA",
        category: "DILIGENCE",
        ownerRole: "DEVELOPMENT_MANAGER",
        notes: "Validate existing structure, roof/MEP remaining life, asbestos/DSS abatement, and CapEx scope.",
      },
      {
        stage: "PRE_CLOSE",
        title: "As-Is & As-Stabilized AACI Appraisal + CapEx Budget Validation",
        category: "FINANCING",
        ownerRole: "LENDER",
        notes: "Support bridge / value-add acquisition debt with lender-addressed AACI valuation.",
      },
      {
        stage: "PRE_CLOSE",
        title: "Bridge / Value-Add Loan Commitment, Title Insurance & Closing Funds",
        category: "FINANCING",
        ownerRole: "LENDER",
        notes: "Satisfy Closing CPs, register commercial title policy, and fund existing-building acquisition.",
      },
    ],
    POST_CLOSE: [
      {
        stage: "POST_CLOSE",
        title: "Property Manager Takeover & Existing Tenant Notices of Attornment",
        category: "OPERATIONS",
        ownerRole: "PROPERTY_MANAGER",
        notes: "Transition existing leases, security deposits, utility accounts, and municipal tax billing.",
      },
      {
        stage: "POST_CLOSE",
        title: "Value-Add Building Permits, Heritage/MEP Drawings & GC Tender Award",
        category: "VALUE_ADD_CAPEX",
        ownerRole: "DEVELOPMENT_MANAGER",
        notes: "Issue renovation drawings, secure interior/facade permits, and award CCDC renovation contract.",
      },
      {
        stage: "POST_CLOSE",
        title: "CapEx Renovation Execution, Change Orders & Bridge Draw Certifications",
        category: "VALUE_ADD_CAPEX",
        ownerRole: "DEVELOPMENT_MANAGER",
        notes: "Track hard-cost contingency, 10% lien holdback, and monthly PQS CapEx draw advances.",
      },
      {
        stage: "POST_CLOSE",
        title: "Lease-Up / Re-Tenanting at Market Rents & Stabilized Take-Out Refinance",
        category: "FINANCING",
        ownerRole: "PROJECT_OWNER",
        notes: "Stabilize occupancy/NOI and refinance bridge debt into permanent CMHC or LifeCo financing.",
      },
    ],
  },

  EXISTING_STABILIZED: {
    PRE_CLOSE: [
      {
        stage: "PRE_CLOSE",
        title: "Executed APS, Certified Rent Roll & Tenant Estoppel Certificates",
        category: "LEGAL",
        ownerRole: "LEGAL_COUNSEL",
        notes: "Confirm lease terms, WALT, CAM recovery clauses, and absence of landlord defaults.",
      },
      {
        stage: "PRE_CLOSE",
        title: "Phase I ESA, ASTM E2018 PCA & AACI Valuation Appraisal",
        category: "DILIGENCE",
        ownerRole: "PROJECT_OWNER",
        notes: "Complete lender-compliant third-party technical and valuation diligence.",
      },
      {
        stage: "PRE_CLOSE",
        title: "Permanent Debt Commitment (CMHC / LifeCo / Bank) & Closing CPs",
        category: "FINANCING",
        ownerRole: "LENDER",
        notes: "Clear all blocking conditions precedent, reliance letters, and insurance COI.",
      },
      {
        stage: "PRE_CLOSE",
        title: "Statement of Adjustments, Title Insurance & Acquisition Closing",
        category: "LEGAL",
        ownerRole: "LEGAL_COUNSEL",
        notes: "Reconcile property tax, utility, and rent adjustments; wire closing funds and register title.",
      },
    ],
    POST_CLOSE: [
      {
        stage: "POST_CLOSE",
        title: "Property Management Onboarding & Tenant Notices of Attornment",
        category: "OPERATIONS",
        ownerRole: "PROPERTY_MANAGER",
        notes: "Notify all tenants of new ownership/rent payment instructions and transfer security deposits.",
      },
      {
        stage: "POST_CLOSE",
        title: "Municipal Tax, Hydro/Gas/Water & Vendor Contract Transfers",
        category: "OPERATIONS",
        ownerRole: "PROPERTY_MANAGER",
        notes: "Move utility accounts, snow/landscaping, elevator, and HVAC maintenance contracts to new owner.",
      },
      {
        stage: "POST_CLOSE",
        title: "CAM / Operating Expense Reconciliation & Annual Budget Sync",
        category: "OPERATIONS",
        ownerRole: "PROPERTY_MANAGER",
        notes: "Classify recoverable vs. non-recoverable operating bills and sync verified NOI to Project Statistics.",
      },
      {
        stage: "POST_CLOSE",
        title: "Lease Renewal Calendar (180/90/60-Day Alerts) & Preventative CapEx Plan",
        category: "OPERATIONS",
        ownerRole: "PROPERTY_MANAGER",
        notes: "Activate automated lease option notice tracking and schedule PCA preventative maintenance.",
      },
    ],
  },
};
