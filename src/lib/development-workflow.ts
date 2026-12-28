import type { ServiceCategory } from "./constants";

export type DevelopmentPhaseKey =
  | "PRE_DEVELOPMENT"
  | "ENTITLEMENTS_REZONING"
  | "SITE_PLAN_PERMITS"
  | "FINANCING_TENDERING"
  | "CONSTRUCTION_DRAWS"
  | "OCCUPANCY_HANDOVER";

export type DevelopmentItemType =
  | "PERMIT_APPROVAL"
  | "DESIGN_SUBMISSION"
  | "CONSULTANT_DELIVERABLE"
  | "TENDER_BID"
  | "CONSTRUCTION_DRAW"
  | "SITE_INSPECTION"
  | "RFI_CHANGE_ORDER"
  | "HANDOVER_ITEM";

export type DevelopmentManagementMode =
  | "OWNER_LED"
  | "CO_DEVELOPMENT"
  | "EXTERNAL_DM";

export const DEVELOPMENT_MANAGEMENT_MODES: {
  value: DevelopmentManagementMode;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    value: "OWNER_LED",
    label: "Owner as Development Manager",
    shortLabel: "Owner-Led DM",
    description:
      "The Project Owner directly leads all 6 development phases, permits, consultant coordination, and draws without an external DM.",
  },
  {
    value: "CO_DEVELOPMENT",
    label: "Co-Development Manager (Owner + DM)",
    shortLabel: "Co-Development",
    description:
      "The Project Owner and an external Development Manager jointly coordinate phases, consultant deliverables, tenders, and draws.",
  },
  {
    value: "EXTERNAL_DM",
    label: "External Development Manager",
    shortLabel: "External DM",
    description:
      "An external Development Manager firm coordinates day-to-day development phases on behalf of the Project Owner.",
  },
];

export type DevelopmentItemStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "APPROVED"
  | "BLOCKED";

export interface DevelopmentPhaseMeta {
  key: DevelopmentPhaseKey;
  order: number;
  label: string;
  shortLabel: string;
  summary: string;
  keyDisciplines: ServiceCategory[];
  gateDeliverable: string;
}

export const DEVELOPMENT_PHASES: DevelopmentPhaseMeta[] = [
  {
    key: "PRE_DEVELOPMENT",
    order: 1,
    label: "Pre-Development & Feasibility",
    shortLabel: "1. Pre-Dev",
    summary:
      "Land assembly, site due diligence, survey, geotechnical, Phase I/II ESA, concept massing, and initial development pro forma.",
    keyDisciplines: ["SURVEYOR", "ENVIRONMENTAL", "GEOTECHNICAL", "ARCHITECT", "PLANNER"],
    gateDeliverable: "Feasibility Sign-Off & Concept Massing",
  },
  {
    key: "ENTITLEMENTS_REZONING",
    order: 2,
    label: "Entitlements & Rezoning",
    shortLabel: "2. Rezoning",
    summary:
      "Official Plan & Zoning By-Law Amendments (OPA/ZBA), municipal planning consultations, Traffic Impact, Acoustic, and Heritage studies.",
    keyDisciplines: [
      "PLANNER",
      "ARCHITECT",
      "TRAFFIC_CONSULTANT",
      "CIVIL_ENGINEER",
      "HERITAGE_CONSULTANT",
      "ACOUSTIC_CONSULTANT",
    ],
    gateDeliverable: "Council Zoning / Rezoning Approval",
  },
  {
    key: "SITE_PLAN_PERMITS",
    order: 3,
    label: "Site Plan & Building Permits",
    shortLabel: "3. Permits",
    summary:
      "Site Plan Approval (SPA / DP), Issued-for-Permit (IFP) Arch/Struct/MEP/Civil drawings, Stormwater & Energy modelling, DCs, and Building Permit.",
    keyDisciplines: [
      "ARCHITECT",
      "STRUCTURAL_ENGINEER",
      "MEP_ENGINEER",
      "CIVIL_ENGINEER",
      "ENERGY_CONSULTANT",
    ],
    gateDeliverable: "Notice of Approval Conditions (NOAC) & Full Building Permit",
  },
  {
    key: "FINANCING_TENDERING",
    order: 4,
    label: "Construction Financing & GC Tendering",
    shortLabel: "4. Financing & Tender",
    summary:
      "Class A/B PQS Cost Report, AACI As-Complete Appraisal, CMHC MLI Select / Construction Loan commitment, Builder's Risk, and CCDC 2/5B GC award.",
    keyDisciplines: [
      "LENDER",
      "COST_CONSULTANT",
      "APPRAISER",
      "GENERAL_CONTRACTOR",
      "INSURANCE",
      "LEGAL_COUNSEL",
    ],
    gateDeliverable: "Construction Loan Closing & Executed GC Contract",
  },
  {
    key: "CONSTRUCTION_DRAWS",
    order: 5,
    label: "Construction & Draw Management",
    shortLabel: "5. Construction",
    summary:
      "Excavation/shoring, structure & envelope execution, monthly PQS Cost-to-Complete & lender draw certifications, field reviews, and RFIs/change orders.",
    keyDisciplines: [
      "GENERAL_CONTRACTOR",
      "COST_CONSULTANT",
      "LENDER",
      "STRUCTURAL_ENGINEER",
      "MEP_ENGINEER",
      "ARCHITECT",
    ],
    gateDeliverable: "Substantial Performance & Certified Final Draw",
  },
  {
    key: "OCCUPANCY_HANDOVER",
    order: 6,
    label: "Occupancy & Handover to Property Mgmt",
    shortLabel: "6. Occupancy",
    summary:
      "Municipal Occupancy Permit, commissioning, deficiency walk, O&M manuals / as-builts, lease-up, take-out financing, and formal handover to Property Management.",
    keyDisciplines: [
      "GENERAL_CONTRACTOR",
      "ARCHITECT",
      "COMMERCIAL_BROKER",
      "PROPERTY_MANAGER",
      "LENDER",
    ],
    gateDeliverable: "Occupancy Permit & Formal Handover to Property Manager",
  },
];

export const DEVELOPMENT_PHASE_MAP: Record<DevelopmentPhaseKey, DevelopmentPhaseMeta> =
  Object.fromEntries(DEVELOPMENT_PHASES.map((p) => [p.key, p])) as Record<
    DevelopmentPhaseKey,
    DevelopmentPhaseMeta
  >;

export const DEVELOPMENT_ITEM_TYPES: {
  value: DevelopmentItemType;
  label: string;
  shortLabel: string;
}[] = [
  { value: "PERMIT_APPROVAL", label: "Municipal Permit / Approval", shortLabel: "Permit" },
  { value: "DESIGN_SUBMISSION", label: "Design / Drawing Submission", shortLabel: "Design" },
  { value: "CONSULTANT_DELIVERABLE", label: "Consultant Technical Study", shortLabel: "Study" },
  { value: "TENDER_BID", label: "GC Tender / Trade Contract", shortLabel: "Tender" },
  { value: "CONSTRUCTION_DRAW", label: "Construction Draw / PQS Cert", shortLabel: "Draw" },
  { value: "SITE_INSPECTION", label: "Site Inspection / Field Review", shortLabel: "Inspection" },
  { value: "RFI_CHANGE_ORDER", label: "RFI / Change Order", shortLabel: "RFI / CO" },
  { value: "HANDOVER_ITEM", label: "Commissioning / PM Handover", shortLabel: "Handover" },
];

export const DEVELOPMENT_ITEM_TYPE_MAP = Object.fromEntries(
  DEVELOPMENT_ITEM_TYPES.map((t) => [t.value, t])
) as Record<DevelopmentItemType, { value: DevelopmentItemType; label: string; shortLabel: string }>;

export const DEVELOPMENT_ITEM_STATUSES: {
  value: DevelopmentItemStatus;
  label: string;
  badgeClass: string;
}[] = [
  { value: "NOT_STARTED", label: "Not Started", badgeClass: "bg-subtle text-ink-secondary" },
  { value: "IN_PROGRESS", label: "In Progress", badgeClass: "bg-brass-soft text-brass" },
  { value: "SUBMITTED", label: "Submitted / Under Review", badgeClass: "bg-[#e7f0fb] text-[#1d4f8c]" },
  { value: "APPROVED", label: "Approved / Complete", badgeClass: "bg-pine-soft text-pine" },
  { value: "BLOCKED", label: "Blocked / Action Needed", badgeClass: "bg-[#fdecea] text-[#a63026]" },
];

export const DEVELOPMENT_ITEM_STATUS_MAP = Object.fromEntries(
  DEVELOPMENT_ITEM_STATUSES.map((s) => [s.value, s])
) as Record<
  DevelopmentItemStatus,
  { value: DevelopmentItemStatus; label: string; badgeClass: string }
>;

export interface StarterTemplateItem {
  phase: DevelopmentPhaseKey;
  itemType: DevelopmentItemType;
  title: string;
  assignedCategory: ServiceCategory;
  supportingCategories?: ServiceCategory[];
  notes: string;
  onlyIfNotAcquired?: boolean;
}

export const ACQUISITION_STEP_TEMPLATE: StarterTemplateItem = {
  phase: "PRE_DEVELOPMENT",
  itemType: "CONSULTANT_DELIVERABLE",
  title: "Site Acquisition, APS Execution, Title Search & Closing Conditions",
  assignedCategory: "LEGAL_COUNSEL",
  supportingCategories: ["COMMERCIAL_BROKER"],
  notes:
    "Execute Agreement of Purchase and Sale (APS), complete title & off-title searches, waive due diligence conditions, and close land acquisition.",
  onlyIfNotAcquired: true,
};

export const PHASE_STARTER_TEMPLATES: Record<DevelopmentPhaseKey, StarterTemplateItem[]> = {
  PRE_DEVELOPMENT: [
    {
      phase: "PRE_DEVELOPMENT",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "Phase I / II Environmental Site Assessment (ESA) & Record of Site Condition",
      assignedCategory: "ENVIRONMENTAL",
      notes: "Identify historical contamination risks, soil/groundwater testing, and lender-ready ESA reliance.",
    },
    {
      phase: "PRE_DEVELOPMENT",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "Topographic & Legal Boundary Survey (OLS / BCLS)",
      assignedCategory: "SURVEYOR",
      notes: "Establish lot lines, easements, setbacks, and site elevations prior to concept massing.",
    },
    {
      phase: "PRE_DEVELOPMENT",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "Geotechnical Investigation & Borehole Report",
      assignedCategory: "GEOTECHNICAL",
      notes: "Soil bearing capacity, groundwater table, and excavation shoring recommendations.",
    },
    {
      phase: "PRE_DEVELOPMENT",
      itemType: "DESIGN_SUBMISSION",
      title: "Concept Massing, GFA/FSR Yield & Feasibility Study",
      assignedCategory: "ARCHITECT",
      notes: "Confirm buildable GFA, storey count, unit mix, and parking ratio against zoning.",
    },
    {
      phase: "PRE_DEVELOPMENT",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "Initial Official Plan & Zoning Feasibility Opinion",
      assignedCategory: "PLANNER",
      notes: "Assess as-of-right vs. rezoning pathway, municipal timelines, and approval risk.",
    },
  ],
  ENTITLEMENTS_REZONING: [
    {
      phase: "ENTITLEMENTS_REZONING",
      itemType: "PERMIT_APPROVAL",
      title: "Official Plan & Zoning By-Law Amendment (OPA / ZBA) Filing",
      assignedCategory: "PLANNER",
      notes: "Planning rationale, urban design brief, pre-application consultation, and complete municipal filing.",
    },
    {
      phase: "ENTITLEMENTS_REZONING",
      itemType: "DESIGN_SUBMISSION",
      title: "Architectural Rezoning Drawings, Shadow Study & Urban Design Brief",
      assignedCategory: "ARCHITECT",
      notes: "Architectural plans, elevations, angular plane, and sun/shadow studies for municipal review.",
    },
    {
      phase: "ENTITLEMENTS_REZONING",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "Transportation Impact Study (TIS) & Parking Justification",
      assignedCategory: "TRAFFIC_CONSULTANT",
      notes: "Trip generation, loading turning templates, and TDM measures for municipal review.",
    },
    {
      phase: "ENTITLEMENTS_REZONING",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "Functional Servicing & Stormwater Management (FSR / SWM)",
      assignedCategory: "CIVIL_ENGINEER",
      notes: "Confirm municipal water, sanitary capacity, and stormwater retention compliance.",
    },
    {
      phase: "ENTITLEMENTS_REZONING",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "Acoustic / Noise & Heritage Impact Studies (If Required)",
      assignedCategory: "ACOUSTIC_CONSULTANT",
      supportingCategories: ["HERITAGE_CONSULTANT"],
      notes: "Road/rail noise attenuation report and heritage impact assessment for council approval.",
    },
  ],
  SITE_PLAN_PERMITS: [
    {
      phase: "SITE_PLAN_PERMITS",
      itemType: "PERMIT_APPROVAL",
      title: "Site Plan Approval (SPA / DP) — Notice of Approval Conditions",
      assignedCategory: "PLANNER",
      notes: "Resolve municipal departmental comments and clear pre-approval conditions (NOAC).",
    },
    {
      phase: "SITE_PLAN_PERMITS",
      itemType: "DESIGN_SUBMISSION",
      title: "Issued-for-Permit (IFP) Architectural Drawing Set & Code Matrix",
      assignedCategory: "ARCHITECT",
      notes: "100% coordinated architectural permit drawings, OBC/BCBC code matrix, and permit application.",
    },
    {
      phase: "SITE_PLAN_PERMITS",
      itemType: "DESIGN_SUBMISSION",
      title: "Structural Engineering & Shoring Permit Drawings",
      assignedCategory: "STRUCTURAL_ENGINEER",
      notes: "Stamped foundation, excavation shoring, and superstructure permit drawings.",
    },
    {
      phase: "SITE_PLAN_PERMITS",
      itemType: "DESIGN_SUBMISSION",
      title: "Mechanical, Electrical & Plumbing (MEP) Permit Drawings",
      assignedCategory: "MEP_ENGINEER",
      notes: "HVAC, sprinkler/fire protection, electrical vault, and plumbing permit drawings.",
    },
    {
      phase: "SITE_PLAN_PERMITS",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "Energy Modelling, Sustainability & Civil Grading / Site Servicing Permit",
      assignedCategory: "ENERGY_CONSULTANT",
      supportingCategories: ["CIVIL_ENGINEER"],
      notes: "NECB / Toronto Green Standard / Step Code energy model plus final civil grading drawings.",
    },
  ],
  FINANCING_TENDERING: [
    {
      phase: "FINANCING_TENDERING",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "CIQS Class A Quantity Surveyor Cost Budget & Schedule Review",
      assignedCategory: "COST_CONSULTANT",
      notes: "Lender-addressed hard/soft cost audit, cash-flow schedule, and contingency validation.",
    },
    {
      phase: "FINANCING_TENDERING",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "AACI As-Complete & As-Stabilized Development Appraisal",
      assignedCategory: "APPRAISER",
      notes: "Independent market valuation supporting construction loan LTV and CMHC MLI Select underwriting.",
    },
    {
      phase: "FINANCING_TENDERING",
      itemType: "TENDER_BID",
      title: "CCDC 2 / CCDC 5B General Contractor Tender & GMP Award",
      assignedCategory: "GENERAL_CONTRACTOR",
      notes: "Level trade bids, validate allowances/exclusions, and execute stipulated-price or GMP contract.",
    },
    {
      phase: "FINANCING_TENDERING",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "Course-of-Construction (Builder's Risk) & Wrap-Up Liability Insurance",
      assignedCategory: "INSURANCE",
      notes: "Bind lender-compliant Builder's Risk, delayed start-up, and wrap-up CGL policies.",
    },
    {
      phase: "FINANCING_TENDERING",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "Construction Loan Commitment, Legal Security & First Advance",
      assignedCategory: "LENDER",
      supportingCategories: ["LEGAL_COUNSEL"],
      notes: "Satisfy pre-funding CPs, register construction mortgage security, and close first advance.",
    },
  ],
  CONSTRUCTION_DRAWS: [
    {
      phase: "CONSTRUCTION_DRAWS",
      itemType: "CONSTRUCTION_DRAW",
      title: "Monthly PQS Cost-to-Complete & Lender Progress Draw Certification",
      assignedCategory: "COST_CONSULTANT",
      supportingCategories: ["LENDER"],
      notes: "Certify work-in-place, statutory holdback (10%), and cost-to-complete balance for lender advance.",
    },
    {
      phase: "CONSTRUCTION_DRAWS",
      itemType: "SITE_INSPECTION",
      title: "Structural, Shoring & Concrete Field Review Reports",
      assignedCategory: "STRUCTURAL_ENGINEER",
      notes: "Periodic engineer site inspection certificates logged for municipal building inspector.",
    },
    {
      phase: "CONSTRUCTION_DRAWS",
      itemType: "SITE_INSPECTION",
      title: "MEP Rough-In Inspections & Commissioning Readiness Reviews",
      assignedCategory: "MEP_ENGINEER",
      notes: "Verify mechanical, electrical, fire-alarm, and plumbing installations during construction.",
    },
    {
      phase: "CONSTRUCTION_DRAWS",
      itemType: "RFI_CHANGE_ORDER",
      title: "Change Order, RFI Log & Construction Schedule Review",
      assignedCategory: "GENERAL_CONTRACTOR",
      supportingCategories: ["ARCHITECT"],
      notes: "Review GC change directives against hard-cost contingency and track critical path.",
    },
  ],
  OCCUPANCY_HANDOVER: [
    {
      phase: "OCCUPANCY_HANDOVER",
      itemType: "PERMIT_APPROVAL",
      title: "Municipal Occupancy Permit & Life-Safety Sign-Off",
      assignedCategory: "ARCHITECT",
      notes: "Fire marshal testing, elevator TSSA/Technical Safety inspection, and occupancy clearance.",
    },
    {
      phase: "OCCUPANCY_HANDOVER",
      itemType: "HANDOVER_ITEM",
      title: "Substantial Performance Certificate, Deficiency List & Holdback Release",
      assignedCategory: "GENERAL_CONTRACTOR",
      notes: "Publish Certificate of Substantial Performance, track deficiency close-out, and release lien holdback.",
    },
    {
      phase: "OCCUPANCY_HANDOVER",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "Commercial / Residential Lease-Up & Marketing Execution",
      assignedCategory: "COMMERCIAL_BROKER",
      notes: "Execute pre-leasing / lease-up campaign to reach stabilization and take-out loan thresholds.",
    },
    {
      phase: "OCCUPANCY_HANDOVER",
      itemType: "CONSULTANT_DELIVERABLE",
      title: "Take-Out / Permanent Financing Conversion (CMHC / Term Loan)",
      assignedCategory: "LENDER",
      notes: "Convert construction facility into long-term permanent mortgage upon stabilization.",
    },
    {
      phase: "OCCUPANCY_HANDOVER",
      itemType: "HANDOVER_ITEM",
      title: "As-Built Drawings, O&M Manuals & Handover to Property Management",
      assignedCategory: "PROPERTY_MANAGER",
      notes: "Transfer warranties, commissioning reports, and tenant leases to ongoing Property Management.",
    },
  ],
};

export function getSuggestedPhaseSteps(
  phase: DevelopmentPhaseKey,
  options?: { isAcquired?: boolean }
): StarterTemplateItem[] {
  const base = PHASE_STARTER_TEMPLATES[phase] ?? [];
  if (phase === "PRE_DEVELOPMENT" && !options?.isAcquired) {
    return [ACQUISITION_STEP_TEMPLATE, ...base];
  }
  return base;
}

export function isDevelopmentProject(project: {
  dealType?: string | null;
  propertyCategory?: string | null;
  developmentManagementMode?: string | null;
  developmentManagerName?: string | null;
}): boolean {
  return (
    project.dealType === "GROUND_UP_DEVELOPMENT" ||
    project.dealType === "VALUE_ADD_REHAB" ||
    project.propertyCategory === "LAND_FOR_DEVELOPMENT" ||
    project.propertyCategory === "VALUE_ADD_CONVERSION" ||
    project.developmentManagementMode === "OWNER_LED" ||
    project.developmentManagementMode === "CO_DEVELOPMENT" ||
    Boolean(project.developmentManagerName)
  );
}

export function getDevelopmentPhaseIndex(phase: string | null | undefined): number {
  const idx = DEVELOPMENT_PHASES.findIndex((p) => p.key === phase);
  return idx >= 0 ? idx : 0;
}
