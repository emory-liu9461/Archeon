import {
  PHASE_LABELS,
  SERVICE_CATEGORIES,
  parseJsonArray,
  type MilestonePhase,
  type ServiceCategory,
} from "./constants";
import {
  DOCUMENT_TYPE_MAP,
  SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES,
  getProviderFileChecklist,
  isServiceProviderUploadDoc,
  parseProviderRequestedChecklist,
  type DocumentType,
  type ProviderRequestedChecklist,
  type SuggestedDocChecklistItem,
} from "./information-exchange";
import { INTERPARTY_ROUTING_RULES } from "./interparty-routing";

export type ConsultantProgressStatus =
  | "NOT_STARTED"
  | "WAITING_ON_INPUTS"
  | "IN_PROGRESS"
  | "IN_REVIEW"
  | "COMPLETED";

export const CONSULTANT_PROGRESS_OPTIONS: {
  value: ConsultantProgressStatus;
  label: string;
  tone: "neutral" | "amber" | "pine" | "blue";
}[] = [
  { value: "NOT_STARTED", label: "Not Started", tone: "neutral" },
  { value: "WAITING_ON_INPUTS", label: "Waiting on Inputs", tone: "amber" },
  { value: "IN_PROGRESS", label: "In Progress", tone: "blue" },
  { value: "IN_REVIEW", label: "In Review", tone: "amber" },
  { value: "COMPLETED", label: "Completed", tone: "pine" },
];

export interface ConsultantMilestoneStep {
  stepNumber: number;
  milestoneTitle: string;
  ownerDeliverables: string[];
  ownerDocTypes: DocumentType[];
  providerDeliverables: string[];
  peerDependencies?: ServiceCategory[];
}

export interface ConsultantPlaybookEntry {
  whenNeeded: string;
  standardDeliverables: string[];
  upstreamDependencies: ServiceCategory[];
  milestoneSteps?: ConsultantMilestoneStep[];
}

export const CONSULTANT_PLAYBOOK: Record<ServiceCategory, ConsultantPlaybookEntry> = {
  LENDER: {
    whenNeeded: "Early deal sizing through credit approval & funding at closing",
    standardDeliverables: [
      "Indicative Term Sheet & Debt Sizing",
      "Formal Financing Commitment Letter",
      "Closing Funding Instructions & Advance",
    ],
    upstreamDependencies: ["APPRAISER", "ENVIRONMENTAL", "LEGAL_COUNSEL", "INSURANCE"],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Indicative Term Sheet & Debt Sizing",
        ownerDeliverables: [
          "Confirm target loan amount, LTV & amortization preference",
          "Share rent roll / pro-forma & sponsor profile",
        ],
        ownerDocTypes: ["RENT_ROLL_T12", "OWNER_SPONSOR_INFO", "APS_CONTRACT", "CONSTRUCTION_BUDGET"],
        providerDeliverables: [
          "Indicative Term Sheet (rate, spread, LTV & covenants)",
          "Underwriting Conditions & Third-Party Report List",
        ],
      },
      {
        stepNumber: 2,
        milestoneTitle: "Formal Financing Commitment Letter",
        ownerDeliverables: [
          "Provide borrower LP / corporate KYC package & leases",
          "Approve third-party report engagements with lender reliance",
        ],
        ownerDocTypes: ["CORPORATE_ENTITY", "LEASES_ESTOPPELS", "TAX_STRUCTURE", "PRIOR_ENVIRONMENTAL"],
        providerDeliverables: [
          "Credit Committee Underwriting Sign-Off",
          "Executed Formal Financing Commitment Letter",
        ],
        peerDependencies: ["APPRAISER", "ENVIRONMENTAL", "COST_CONSULTANT"],
      },
      {
        stepNumber: 3,
        milestoneTitle: "Closing Funding Instructions & Mortgage Advance",
        ownerDeliverables: [
          "Execute loan security documents & equity injection proof",
          "Deliver final insurance COI naming lender as first loss payee",
        ],
        ownerDocTypes: ["INSURANCE_LOSS_RUNS", "CORPORATE_ENTITY"],
        providerDeliverables: [
          "Final Solicitor Funding Instructions",
          "Wire Mortgage Proceeds at Closing",
        ],
        peerDependencies: ["LEGAL_COUNSEL", "INSURANCE", "TITLE_ESCROW"],
      },
    ],
  },
  MORTGAGE_BROKER: {
    whenNeeded: "Financing sourcing stage to run competitive lender bids & CMHC packaging",
    standardDeliverables: [
      "Debt Financing Memorandum & Underwriting Model",
      "Lender Quote Comparison Matrix",
      "Selected Lender Term Sheet Negotiation",
    ],
    upstreamDependencies: ["APPRAISER"],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Financing Memorandum & Lender Market Launch",
        ownerDeliverables: ["Provide rent roll, APS & sponsor net worth summary"],
        ownerDocTypes: ["RENT_ROLL_T12", "OWNER_SPONSOR_INFO", "APS_CONTRACT", "CONSTRUCTION_BUDGET"],
        providerDeliverables: [
          "Underwriting Model & Debt Financing Memorandum",
          "Distribute Package to Target Canadian Lenders / CMHC",
        ],
      },
      {
        stepNumber: 2,
        milestoneTitle: "Lender Quote Comparison & Term Sheet Selection",
        ownerDeliverables: ["Review competing term sheets & select preferred lender"],
        ownerDocTypes: ["CORPORATE_ENTITY", "LEASES_ESTOPPELS"],
        providerDeliverables: [
          "Side-by-Side Lender Quote Comparison Matrix",
          "Negotiate Final Rate Spread, Covenants & Fee Terms",
        ],
      },
      {
        stepNumber: 3,
        milestoneTitle: "Commitment Satisfaction & Closing Coordination",
        ownerDeliverables: ["Sign commitment letter & deliver remaining KYC/insurance items"],
        ownerDocTypes: ["INSURANCE_LOSS_RUNS"],
        providerDeliverables: [
          "Clear All Lender Pre-Funding Conditions",
          "Confirm CMHC Certificate & Closing Funding Readiness",
        ],
        peerDependencies: ["APPRAISER", "ENVIRONMENTAL"],
      },
    ],
  },
  EQUITY_RAISER: {
    whenNeeded: "Capitalization stage prior to firm APS waiver or construction start",
    standardDeliverables: [
      "Confidential Offering Memorandum (OM) & Investor Deck",
      "JV / LP Capital Commitments & Subscription Agreements",
      "EMD KYC / Suitability Compliance & Equity Closing",
    ],
    upstreamDependencies: ["LEGAL_COUNSEL", "TAX_ADVISOR", "APPRAISER"],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Offering Memorandum & Equity Marketing Launch",
        ownerDeliverables: ["Approve LP waterfall terms & provide sponsor track record"],
        ownerDocTypes: ["OWNER_SPONSOR_INFO", "RENT_ROLL_T12", "CONSTRUCTION_BUDGET", "APS_CONTRACT"],
        providerDeliverables: [
          "Confidential Offering Memorandum (OM) & Financial Model",
          "Launch Outreach to Accredited / Institutional Canadian Investors",
        ],
      },
      {
        stepNumber: 2,
        milestoneTitle: "Soft-Circle Commitments & LP Term Alignment",
        ownerDeliverables: ["Host investor Q&A & confirm LP/GP structure with counsel"],
        ownerDocTypes: ["CORPORATE_ENTITY", "TAX_STRUCTURE"],
        providerDeliverables: [
          "Soft-Circle Investor Commitments Summary",
          "Investor Suitability & EMD KYC Review",
        ],
        peerDependencies: ["LEGAL_COUNSEL", "TAX_ADVISOR"],
      },
      {
        stepNumber: 3,
        milestoneTitle: "Subscription Agreements & Equity Funding",
        ownerDeliverables: ["Countersign LP subscription agreements & trust instructions"],
        ownerDocTypes: ["CORPORATE_ENTITY"],
        providerDeliverables: [
          "Executed Subscription Agreements & EMD Compliance Sign-Off",
          "Coordinate Investor Equity Wires into Closing Trust",
        ],
        peerDependencies: ["LEGAL_COUNSEL"],
      },
    ],
  },
  LEGAL_COUNSEL: {
    whenNeeded: "From APS / LOI review through diligence, security docs & closing registration",
    standardDeliverables: [
      "APS Review, Title & Off-Title Requisition Letter",
      "Borrower LP / Corporate & Loan Security Documentation",
      "Closing Statement of Adjustments & Land Title Registration",
    ],
    upstreamDependencies: ["TITLE_ESCROW", "SURVEYOR", "LENDER"],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "APS Review, Title Search & Requisitions",
        ownerDeliverables: ["Upload executed APS, corporate structure & existing leases"],
        ownerDocTypes: ["APS_CONTRACT", "CORPORATE_ENTITY", "LEASES_ESTOPPELS"],
        providerDeliverables: [
          "Title & Off-Title Municipal Search Report",
          "Formal Requisition Letter & Lease Review Memo",
        ],
      },
      {
        stepNumber: 2,
        milestoneTitle: "Borrower Entity & Lender Security Package",
        ownerDeliverables: ["Confirm signing authorities & beneficial ownership (KYC)"],
        ownerDocTypes: ["CORPORATE_ENTITY", "OWNER_SPONSOR_INFO", "SITE_PLANS_SURVEY"],
        providerDeliverables: [
          "Draft LP / Bare Trust & Corporate Resolutions",
          "Review & Finalize Lender Mortgage & Security Documents",
        ],
        peerDependencies: ["LENDER", "TITLE_ESCROW"],
      },
      {
        stepNumber: 3,
        milestoneTitle: "Closing Adjustments & Land Title Registration",
        ownerDeliverables: ["Wire closing equity & sign final closing package"],
        ownerDocTypes: ["TAX_STRUCTURE"],
        providerDeliverables: [
          "Final Statement of Adjustments & Trust Ledger",
          "Register Transfer & Mortgage on Land Title",
        ],
        peerDependencies: ["LENDER", "TITLE_ESCROW", "TAX_ADVISOR"],
      },
    ],
  },
  APPRAISER: {
    whenNeeded: "Mid-diligence so lender can lock final LTV and financing commitment",
    standardDeliverables: [
      "AACI / CUSPAP Market Valuation Report (As-Is / As-Complete)",
      "Rent & Cap Rate Comparables Schedule",
      "Lender Reliance Letter",
    ],
    upstreamDependencies: ["PLANNER"],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Engagement & Site Inspection",
        ownerDeliverables: [
          "Provide rent roll, T12 & executed APS/plans",
          "Confirm site inspection walkthrough date",
        ],
        ownerDocTypes: ["RENT_ROLL_T12", "APS_CONTRACT", "SITE_PLANS_SURVEY", "CONSTRUCTION_BUDGET"],
        providerDeliverables: [
          "Confirm Lender Panel Eligibility & Engagement Letter",
          "Complete Physical Site & Comparable Property Inspection",
        ],
      },
      {
        stepNumber: 2,
        milestoneTitle: "Draft AACI Valuation & Comps Review",
        ownerDeliverables: ["Share commercial leases, operating bills & tax assessment"],
        ownerDocTypes: ["LEASES_ESTOPPELS", "OPERATING_BILLS", "TAX_STRUCTURE"],
        providerDeliverables: [
          "Draft CUSPAP / AACI Market Valuation Report",
          "Market Rent & Cap Rate Comparables Schedule",
        ],
        peerDependencies: ["PLANNER"],
      },
      {
        stepNumber: 3,
        milestoneTitle: "Final AACI Report & Lender Reliance Letter",
        ownerDeliverables: ["Confirm lender reliance addressee name & address"],
        ownerDocTypes: [],
        providerDeliverables: [
          "Final Signed AACI Commercial Appraisal PDF",
          "Formal Lender Reliance Letter (routed directly to Lender)",
        ],
      },
    ],
  },
  ENVIRONMENTAL: {
    whenNeeded: "Early diligence to clear site contamination risk before waiving conditions",
    standardDeliverables: [
      "CSA Z768 Phase I Environmental Site Assessment",
      "Phase II Soil/Groundwater Sampling or RSC Filing (if triggered)",
      "Lender & Owner Reliance Letter",
    ],
    upstreamDependencies: [],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Historical Records Review & Site Reconnaissance",
        ownerDeliverables: [
          "Upload any prior Phase I/II ESAs or RSC filings",
          "Complete owner environmental questionnaire & grant site access",
        ],
        ownerDocTypes: ["PRIOR_ENVIRONMENTAL", "SITE_PLANS_SURVEY"],
        providerDeliverables: [
          "ERIS / Regulatory Database & Historical Aerial Review",
          "On-Site Environmental Walkthrough & Interviews",
        ],
      },
      {
        stepNumber: 2,
        milestoneTitle: "CSA Z768 Phase I ESA Report",
        ownerDeliverables: ["Confirm any tank/chemical disclosures & review draft findings"],
        ownerDocTypes: ["PRIOR_ENVIRONMENTAL"],
        providerDeliverables: [
          "Completed CSA Z768 Phase I Environmental Site Assessment",
          "Phase II / DSS Recommendations (only if RECs identified)",
        ],
      },
      {
        stepNumber: 3,
        milestoneTitle: "Lender Reliance Letter & Sign-Off",
        ownerDeliverables: ["Provide exact lender entity name for reliance"],
        ownerDocTypes: [],
        providerDeliverables: [
          "Final Signed Phase I/II ESA & Lender Reliance Letter",
          "Auto-Route Cleared ESA to Lender & Legal Counsel",
        ],
      },
    ],
  },
  ENGINEERING_PCA: {
    whenNeeded: "Physical diligence window prior to APS condition waiver & lender sign-off",
    standardDeliverables: [
      "ASTM E2018 Property Condition Assessment (PCA)",
      "10-Year Capital Reserve & Immediate Repairs Schedule",
      "Building Envelope / Roof Inspection Summary",
    ],
    upstreamDependencies: [],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Building Records Review & Physical Site Audit",
        ownerDeliverables: [
          "Upload roof warranties, MEP logs & 24-mo utility history",
          "Arrange roof, mechanical room & sample unit access",
        ],
        ownerDocTypes: ["CAPEX_ENGINEERING", "OPERATING_BILLS", "PRIOR_ENVIRONMENTAL"],
        providerDeliverables: [
          "On-Site Structural, Envelope, Roof & MEP Walkthrough",
          "Preliminary Red-Flag / Immediate Repair Summary",
        ],
      },
      {
        stepNumber: 2,
        milestoneTitle: "ASTM E2018 PCA & 10-Year CapEx Reserve Table",
        ownerDeliverables: ["Review draft CapEx table & confirm planned owner upgrades"],
        ownerDocTypes: ["CAPEX_ENGINEERING"],
        providerDeliverables: [
          "Full ASTM E2018 Property Condition Assessment Report",
          "10-Year Capital Expenditure & Replacement Reserve Schedule",
        ],
      },
      {
        stepNumber: 3,
        milestoneTitle: "Final Lender-Compliant PCA & Reliance",
        ownerDeliverables: ["Confirm lender reliance addressee"],
        ownerDocTypes: [],
        providerDeliverables: [
          "Final Sealed PCA Report & Lender Reliance Letter",
        ],
      },
    ],
  },
  PLANNER: {
    whenNeeded: "Pre-development & entitlements before permit drawings and construction debt",
    standardDeliverables: [
      "Planning Rationale & Official Plan / Zoning Conformity Memo",
      "OPA / ZBA / Site Plan Approval (SPA) Submission Package",
      "Municipal Zoning Approval Notes & Conditions",
    ],
    upstreamDependencies: ["SURVEYOR", "ARCHITECT", "TRAFFIC_CONSULTANT"],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Zoning Feasibility & Municipal Pre-Consultation",
        ownerDeliverables: [
          "Share existing legal survey, parcel details & target density",
          "Approve development program (units, storeys, commercial GFA)",
        ],
        ownerDocTypes: ["SITE_PLANS_SURVEY", "ZONING_ENTITLEMENTS"],
        providerDeliverables: [
          "Official Plan & Zoning By-Law Conformity Memo",
          "Municipal Pre-Application Consultation & Checklist",
        ],
        peerDependencies: ["SURVEYOR"],
      },
      {
        stepNumber: 2,
        milestoneTitle: "OPA / ZBA / Site Plan Approval (SPA) Submission",
        ownerDeliverables: ["Pay municipal application fees & sign owner authorization"],
        ownerDocTypes: ["ZONING_ENTITLEMENTS"],
        providerDeliverables: [
          "Planning Rationale Report & Complete Municipal Submission",
          "Coordinate Comment Responses with City Planning Staff",
        ],
        peerDependencies: ["ARCHITECT", "TRAFFIC_CONSULTANT"],
      },
      {
        stepNumber: 3,
        milestoneTitle: "Zoning Approval Notes & Entitlement Clearance",
        ownerDeliverables: ["Accept Section 37 / CAC / municipal approval conditions"],
        ownerDocTypes: [],
        providerDeliverables: [
          "Final Municipal Zoning Approval Notes (auto-routed to Lender & Architect)",
          "Site Plan Notice of Approval Conditions (NOAC)",
        ],
      },
    ],
  },
  TITLE_ESCROW: {
    whenNeeded: "Pre-closing once legal title search and lender instructions are issued",
    standardDeliverables: [
      "Commercial Owner & Lender Title Insurance Commitment",
      "Zoning & Survey Alternative Endorsements",
      "Gap Coverage & Closing Escrow Release",
    ],
    upstreamDependencies: ["LEGAL_COUNSEL", "SURVEYOR"],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Title Insurance Order & Underwriting Review",
        ownerDeliverables: ["Share executed APS, borrower entity & existing survey"],
        ownerDocTypes: ["APS_CONTRACT", "CORPORATE_ENTITY", "SITE_PLANS_SURVEY"],
        providerDeliverables: [
          "Commercial Title Policy Quote & Required Endorsements",
          "Review Off-Title & Survey Exception Items",
        ],
        peerDependencies: ["LEGAL_COUNSEL"],
      },
      {
        stepNumber: 2,
        milestoneTitle: "Title Commitment & Gap Coverage Issuance",
        ownerDeliverables: ["Approve final policy premium & endorsement list"],
        ownerDocTypes: [],
        providerDeliverables: [
          "Owner & Lender Commercial Title Insurance Commitment",
          "Gap Coverage & Registration Release Confirmation",
        ],
        peerDependencies: ["LEGAL_COUNSEL", "SURVEYOR"],
      },
    ],
  },
  SURVEYOR: {
    whenNeeded: "Project kickoff so architects, planners, and lawyers work off verified boundaries",
    standardDeliverables: [
      "OLS / BCLS Reference Plan or Real Property Report (RPR)",
      "Topographic & Boundary Survey (CAD / PDF)",
      "Easement & Encroachment Verification",
    ],
    upstreamDependencies: [],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Field Survey & Parcel Verification",
        ownerDeliverables: ["Share prior reference plan / deed & authorize site entry"],
        ownerDocTypes: ["SITE_PLANS_SURVEY"],
        providerDeliverables: [
          "On-Site Boundary & Topographic Field Measurements",
          "Easement & Setback Encroachment Check",
        ],
      },
      {
        stepNumber: 2,
        milestoneTitle: "Certified OLS / BCLS Survey Delivery",
        ownerDeliverables: ["Confirm recipient CAD format for Architect & Counsel"],
        ownerDocTypes: [],
        providerDeliverables: [
          "Certified Reference Plan / RPR (PDF + AutoCAD)",
          "Draft Plan Registration (if subdivision / severance required)",
        ],
      },
    ],
  },
  INSURANCE: {
    whenNeeded: "2–3 weeks prior to closing or construction mobilization for lender COI clearance",
    standardDeliverables: [
      "Property / Builder's Risk & CGL Coverage Binder",
      "Certificate of Insurance (COI) Naming Lender as Loss Payee",
      "Replacement Cost & Loss-Run Underwriting Summary",
    ],
    upstreamDependencies: ["LENDER"],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Market Quote & Coverage Structuring",
        ownerDeliverables: [
          "Provide 5-year loss runs, construction class & sprinkler specs",
          "Share lender insurance covenants from commitment letter",
        ],
        ownerDocTypes: ["INSURANCE_LOSS_RUNS", "CAPEX_ENGINEERING", "LEASES_ESTOPPELS"],
        providerDeliverables: [
          "Marketed Property / Builder's Risk & CGL Insurance Quotes",
          "Replacement Cost & Deductible Recommendation",
        ],
      },
      {
        stepNumber: 2,
        milestoneTitle: "Policy Binding & Lender COI Clearance",
        ownerDeliverables: ["Approve quote & authorize binding premium payment"],
        ownerDocTypes: ["INSURANCE_LOSS_RUNS"],
        providerDeliverables: [
          "Bound Policy & Certificate of Insurance (COI) Naming Lender",
          "Confirm Satisfaction of All Lender Insurance Conditions",
        ],
        peerDependencies: ["LENDER"],
      },
    ],
  },
  ARCHITECT: {
    whenNeeded: "Feasibility massing through Site Plan Approval (SPA), Building Permit & tender",
    standardDeliverables: [
      "Concept Massing, GFA & Unit Yield Study",
      "DP / SPA & Building Permit Drawing Set (IFC)",
      "Contract Administration & Occupancy Sign-Off",
    ],
    upstreamDependencies: ["SURVEYOR", "PLANNER"],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Concept Massing & Yield Feasibility",
        ownerDeliverables: ["Provide site survey, target unit mix & budget parameters"],
        ownerDocTypes: ["SITE_PLANS_SURVEY", "ZONING_ENTITLEMENTS", "CONSTRUCTION_BUDGET"],
        providerDeliverables: [
          "Concept Massing, GFA & Unit Yield Package",
          "Building Code & Zoning Envelope Compliance Summary",
        ],
        peerDependencies: ["SURVEYOR"],
      },
      {
        stepNumber: 2,
        milestoneTitle: "DP / SPA & Building Permit Drawing Set",
        ownerDeliverables: ["Sign off floor plates & coordinate engineering sub-consultants"],
        ownerDocTypes: ["CONSTRUCTION_BUDGET"],
        providerDeliverables: [
          "Coordinated Site Plan Approval (SPA) Architectural Set",
          "Stamped Building Permit Submission Drawings",
        ],
        peerDependencies: ["PLANNER"],
      },
      {
        stepNumber: 3,
        milestoneTitle: "Issued for Construction (IFC) & Field Review",
        ownerDeliverables: ["Approve final finishes & value-engineering adjustments"],
        ownerDocTypes: [],
        providerDeliverables: [
          "Issued-for-Construction (IFC) Drawings & Tender Addenda",
          "Periodic Field Reviews & Occupancy Sign-Off",
        ],
      },
    ],
  },
  COST_CONSULTANT: {
    whenNeeded: "Pre-construction budget validation and monthly lender draw certifications",
    standardDeliverables: [
      "CIQS Class B / Class A Independent Cost Report",
      "Hard-Cost Contingency & CCDC Contract Audit",
      "Monthly Construction Progress & Draw Certificates",
    ],
    upstreamDependencies: ["ARCHITECT", "GENERAL_CONTRACTOR"],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Independent Pre-Construction Cost Review (PQS)",
        ownerDeliverables: ["Upload hard/soft cost budget, drawings & GC tender summary"],
        ownerDocTypes: ["CONSTRUCTION_BUDGET", "SITE_PLANS_SURVEY"],
        providerDeliverables: [
          "CIQS Independent Cost-to-Complete & Contingency Audit",
          "Lender Pre-Construction Reliance Report (auto-routed to Lender)",
        ],
        peerDependencies: ["ARCHITECT", "GENERAL_CONTRACTOR"],
      },
      {
        stepNumber: 2,
        milestoneTitle: "Monthly Lender Draw Certifications",
        ownerDeliverables: ["Submit monthly GC progress billing & change order log"],
        ownerDocTypes: ["CONSTRUCTION_BUDGET"],
        providerDeliverables: [
          "Monthly Site Inspection & Progress Draw Certificate",
          "Cost-to-Complete & Holdback Verification for Lender Advance",
        ],
      },
    ],
  },
  TAX_ADVISOR: {
    whenNeeded: "Prior to closing structure lock-in for LP setup, GST/HST, and LTT optimization",
    standardDeliverables: [
      "Acquisition / LP Tax Structuring Memo",
      "GST/HST & Provincial Land Transfer Tax (LTT) Filing Plan",
      "Property Tax Assessment & Capital Gains Review",
    ],
    upstreamDependencies: ["LEGAL_COUNSEL"],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Entity & Acquisition Tax Structuring Memo",
        ownerDeliverables: ["Provide borrower LP structure, APS & current tax bills"],
        ownerDocTypes: ["CORPORATE_ENTITY", "APS_CONTRACT", "TAX_STRUCTURE"],
        providerDeliverables: [
          "LP / Bare Trust & Co-Ownership Tax Structuring Memo",
          "Provincial LTT & GST/HST Election Strategy",
        ],
        peerDependencies: ["LEGAL_COUNSEL"],
      },
      {
        stepNumber: 2,
        milestoneTitle: "Closing Tax Filings & Ongoing Assessment Review",
        ownerDeliverables: ["Confirm GST/HST registration numbers & final closing statement"],
        ownerDocTypes: ["TAX_STRUCTURE", "RENT_ROLL_T12"],
        providerDeliverables: [
          "Final GST/HST Self-Assessment & Closing Tax Sign-Off",
          "Municipal Property Tax Assessment Appeal Review",
        ],
      },
    ],
  },
  PROPERTY_MANAGER: {
    whenNeeded: "Onboarding ahead of closing and ongoing operations, leasing & reporting",
    standardDeliverables: [
      "Verified Rent Roll, Lease Abstracts & Operating Budget",
      "Monthly Owner Statements, Utility & Tax Bill Administration",
      "Tenant Onboarding & Preventative Maintenance Plan",
    ],
    upstreamDependencies: ["LEGAL_COUNSEL"],
    milestoneSteps: [
      {
        stepNumber: 1,
        milestoneTitle: "Pre-Closing Takeover & Lease Verification",
        ownerDeliverables: ["Share current rent roll, executed leases & utility/tax bills"],
        ownerDocTypes: ["RENT_ROLL_T12", "LEASES_ESTOPPELS", "OPERATING_BILLS"],
        providerDeliverables: [
          "Verified Rent Roll & Tenant Estoppel Audit",
          "Year-1 Operating & CAM Recovery Budget",
        ],
      },
      {
        stepNumber: 2,
        milestoneTitle: "Day-1 Property Operations & Monthly Reporting",
        ownerDeliverables: ["Authorize PM upload permissions & operating bank account"],
        ownerDocTypes: ["INSURANCE_LOSS_RUNS", "CAPEX_ENGINEERING"],
        providerDeliverables: [
          "Tenant Welcome Notices & Rent Collection Onboarding",
          "Monthly Operating Statements, Leases & Bills in Vault",
        ],
      },
    ],
  },
  COMMERCIAL_BROKER: {
    whenNeeded: "Acquisition sourcing, pre-leasing velocity, or disposition marketing",
    standardDeliverables: [
      "Market Comps, Rent Roll Benchmark & BOV",
      "Leasing / Disposition Marketing Package & Tours",
      "Executed LOIs / Offers to Lease or Purchase",
    ],
    upstreamDependencies: [],
  },
  TRAFFIC_CONSULTANT: {
    whenNeeded: "Entitlements & Site Plan Approval stage alongside Planner and Architect",
    standardDeliverables: [
      "Traffic Impact Study (TIS) & Intersection Analysis",
      "Parking Justification & Loading / TDM Plan",
      "Municipal Transportation Response Memo",
    ],
    upstreamDependencies: ["ARCHITECT", "PLANNER"],
  },
  ENERGY_CONSULTANT: {
    whenNeeded: "Design / CMHC MLI Select application stage to qualify energy efficiency points",
    standardDeliverables: [
      "ASHRAE / NECB Whole-Building Energy Model",
      "CMHC MLI Select Energy Efficiency Attestation",
      "GHG & Mechanical Efficiency Recommendations",
    ],
    upstreamDependencies: ["ARCHITECT", "MEP_ENGINEER"],
  },
  GEOTECHNICAL: {
    whenNeeded: "Early pre-development before structural foundation and excavation design",
    standardDeliverables: [
      "Borehole Investigation & Geotechnical Report",
      "Foundation Bearing, Shoring & Dewatering Specs",
      "Hydrogeological Assessment (if required)",
    ],
    upstreamDependencies: ["SURVEYOR"],
  },
  STRUCTURAL_ENGINEER: {
    whenNeeded: "Schematic design through Building Permit drawings and construction inspections",
    standardDeliverables: [
      "Structural Framing & Foundation System Design",
      "Stamped Building Permit & IFC Structural Drawings",
      "Field Review Reports & Structural Occupancy Sign-Off",
    ],
    upstreamDependencies: ["ARCHITECT", "GEOTECHNICAL"],
  },
  MEP_ENGINEER: {
    whenNeeded: "Design development through Building Permit & commissioning",
    standardDeliverables: [
      "HVAC, Plumbing, Fire Protection & Electrical Design",
      "Stamped Permit Drawings & Utility Servicing Loads",
      "Systems Commissioning & Balancing Sign-Off",
    ],
    upstreamDependencies: ["ARCHITECT"],
  },
  CIVIL_ENGINEER: {
    whenNeeded: "Site Plan Approval & municipal servicing permit stage",
    standardDeliverables: [
      "Site Grading, Drainage & Stormwater Management (SWM) Report",
      "Functional Servicing Report (Water / Sanitary / Storm)",
      "Municipal Servicing Agreement & Permit Drawings",
    ],
    upstreamDependencies: ["SURVEYOR", "GEOTECHNICAL", "ARCHITECT"],
  },
  GENERAL_CONTRACTOR: {
    whenNeeded: "Pre-construction tendering, CCDC contract execution & physical build",
    standardDeliverables: [
      "Pre-Construction Cost Estimate & Construction Schedule",
      "Executed CCDC 2 / CCDC 5B Contract & Subtrade Tenders",
      "Monthly Progress Billing & Substantial Performance Certificate",
    ],
    upstreamDependencies: ["ARCHITECT", "STRUCTURAL_ENGINEER", "MEP_ENGINEER", "COST_CONSULTANT"],
  },
  PROJECT_MANAGER: {
    whenNeeded: "End-to-end owner representation coordinating consultants, schedule & budget",
    standardDeliverables: [
      "Master Project Schedule & Consultant Coordination Matrix",
      "Monthly Budget vs. Actuals & Risk Register Report",
      "Permit, Tender & Occupancy Handover Management",
    ],
    upstreamDependencies: [],
  },
  ACOUSTIC_CONSULTANT: {
    whenNeeded: "Entitlements & design stage for road/rail noise clearance and STC compliance",
    standardDeliverables: [
      "Environmental Noise & Vibration Feasibility Study",
      "Glazing / Wall STC & Mechanical Noise Control Specs",
      "Municipal Acoustic Verification Letter",
    ],
    upstreamDependencies: ["ARCHITECT", "PLANNER"],
  },
  HERITAGE_CONSULTANT: {
    whenNeeded: "Pre-application & entitlements on designated or listed heritage properties",
    standardDeliverables: [
      "Heritage Impact Assessment (HIA)",
      "Conservation & Facade Retention Plan",
      "Municipal Heritage Board Approval Support",
    ],
    upstreamDependencies: ["ARCHITECT", "PLANNER"],
  },
};

export interface NextMilestoneActionPlan {
  milestoneTitle: string;
  milestoneDueDate: string | null;
  milestoneStatus: string;
  linkedMilestoneId: string | null;
  stepNumber: number;
  totalSteps: number;
  ownerActionItems: {
    label: string;
    done: boolean;
  }[];
  ownerRequiredFiles: SuggestedDocChecklistItem[];
  ownerCustomRequests: {
    id: string;
    title: string;
    notes?: string;
    docId?: string | null;
    status: "REQUESTED" | "PROVIDED" | "VERIFIED";
  }[];
  providerDeliverables: {
    label: string;
    done: boolean;
  }[];
  providerRequiredFiles: {
    docType: DocumentType;
    shortLabel: string;
    producerCategory: ServiceCategory;
    producerLabel: string;
    uploaded: boolean;
    fileName?: string | null;
  }[];
  providerCustomItems: {
    id: string;
    title: string;
    notes?: string;
    uploaded: boolean;
  }[];
  isProviderConfirmed: boolean;
  confirmedByFirm: string | null;
  confirmedAt: string | null;
  providerNote: string | null;
  notNeededLabels: string[];
  peerDependencies: {
    category: ServiceCategory;
    label: string;
    ready: boolean;
    statusLabel: string;
  }[];
}

export interface ConsultantWorkItem {
  requirementId: string;
  category: ServiceCategory;
  roleLabel: string;
  roleDetailLabel: string;
  title: string;
  scopeSummary: string;
  priority: string;
  requirementStatus: string;
  phase: MilestonePhase;
  phaseLabel: string;
  dueDate: string | null;
  targetBudget: number | null;

  // Who the consultant is
  assignmentSource: "ARCHEON_AWARDED" | "EXTERNAL_ASSIGNED" | "SOURCING" | "UNASSIGNED";
  firmName: string | null;
  contactName: string | null;
  contactEmail: string | null;
  feeSummary: string | null;
  turnaroundDays: number | null;
  invitationsCount: number;
  bidsCount: number;

  // Where they're needed
  whenNeeded: string;
  downstreamRoles: ServiceCategory[];

  // Deliverables
  deliverables: string[];
  linkedMilestones: {
    id: string;
    title: string;
    status: string;
    dueDate: string;
    ownerName: string;
    notes: string | null;
  }[];
  completedMilestones: number;

  // Focused Next-Milestone Two-Sided Plan (Owner vs. Service Provider)
  nextMilestonePlan: NextMilestoneActionPlan;

  // What is needed for them to complete their work (full lifecycle checklist)
  fileChecklist: SuggestedDocChecklistItem[];
  sharedFileCount: number;
  missingOrPendingFiles: SuggestedDocChecklistItem[];
  restrictedFiles: SuggestedDocChecklistItem[];
  openPeerRequests: {
    id: string;
    subject: string;
    fromName: string;
    toName: string;
    status: string;
  }[];
  upstreamChecks: {
    category: ServiceCategory;
    label: string;
    ready: boolean;
    statusLabel: string;
  }[];
  neededInputsNote: string | null;

  // Overall consultant work progress
  consultantProgress: ConsultantProgressStatus;
  needsAttention: boolean;
}

const THIRD_PARTY_OUTPUT_DOCS = new Set<DocumentType>([
  "ZONING_APPROVAL_NOTES",
  "QS_COSTING_REPORT",
  "ENVIRONMENTAL_REPORT",
  "APPRAISAL_REPORT",
  "COMMITMENT_LETTER",
]);

function buildFallbackSteps(
  category: ServiceCategory,
  playbook: ConsultantPlaybookEntry,
  ownerOnlyDocs: SuggestedDocChecklistItem[]
): ConsultantMilestoneStep[] {
  const firstBatchDocs = ownerOnlyDocs.slice(0, 3).map((d) => d.meta.type);
  const secondBatchDocs = ownerOnlyDocs.slice(3, 6).map((d) => d.meta.type);
  const d0 = playbook.standardDeliverables[0] ?? "Kickoff Review & Draft Findings";
  const d1 = playbook.standardDeliverables[1] ?? "Formal Technical Submission";
  const d2 = playbook.standardDeliverables[2] ?? "Final Sign-Off & Reliance Letter";

  return [
    {
      stepNumber: 1,
      milestoneTitle: d0,
      ownerDeliverables: [
        "Confirm engagement scope & provide initial site/building package",
      ],
      ownerDocTypes: firstBatchDocs,
      providerDeliverables: [d0],
      peerDependencies: playbook.upstreamDependencies.slice(0, 2),
    },
    {
      stepNumber: 2,
      milestoneTitle: d1,
      ownerDeliverables: ["Review draft submission & provide any follow-up clarifications"],
      ownerDocTypes: secondBatchDocs.length > 0 ? secondBatchDocs : firstBatchDocs.slice(0, 2),
      providerDeliverables: [d1, d2].filter(Boolean),
      peerDependencies: playbook.upstreamDependencies,
    },
  ];
}

export function buildConsultantWorkItem(input: {
  requirement: {
    id: string;
    category: string;
    title: string;
    priority: string;
    status: string;
    scopeSummary: string;
    targetBudget: number | null;
    dueDate: string | null;
    awardedBidId: string | null;
    assignedFirmName?: string | null;
    assignedContactName?: string | null;
    assignedContactEmail?: string | null;
    assignedDeliverables?: string | null;
    neededInputsNote?: string | null;
    consultantProgress?: string | null;
    providerRequestedChecklist?: string | null;
    invitations: { id: string }[];
    bids: {
      id: string;
      status: string;
      leadContact: string;
      turnaroundDays: number;
      feeAmount: number | null;
      loanAmount: number | null;
      interestRate: number | null;
      deliverables: string | null;
      provider: {
        name: string;
        contactName: string;
        contactEmail: string;
      };
    }[];
  };
  project: {
    dealType: string;
    status?: string;
    defaultFileAccess: string;
    requirements: {
      id: string;
      category: string;
      status: string;
      consultantProgress?: string | null;
    }[];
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
      sourceCategory?: string | null;
    }[];
    milestones: {
      id: string;
      requirementId: string | null;
      title: string;
      phase: string;
      ownerName: string;
      status: string;
      dueDate: string;
      notes: string | null;
    }[];
    interPartyRequests: {
      id: string;
      fromCategory: string | null;
      toCategory: string | null;
      fromName: string;
      toName: string;
      subject: string;
      status: string;
    }[];
  };
}): ConsultantWorkItem {
  const { requirement: req, project } = input;
  const category = (SERVICE_CATEGORIES[req.category as ServiceCategory]
    ? req.category
    : "LENDER") as ServiceCategory;
  const catMeta = SERVICE_CATEGORIES[category];
  const playbook = CONSULTANT_PLAYBOOK[category];

  // 1. Who is the consultant?
  const winningBid = req.bids.find(
    (b) => b.id === req.awardedBidId || b.status === "AWARDED"
  );

  let assignmentSource: ConsultantWorkItem["assignmentSource"] = "UNASSIGNED";
  let firmName: string | null = null;
  let contactName: string | null = null;
  let contactEmail: string | null = null;
  let feeSummary: string | null = null;
  let turnaroundDays: number | null = null;

  if (winningBid) {
    assignmentSource = "ARCHEON_AWARDED";
    firmName = winningBid.provider.name;
    contactName = winningBid.leadContact || winningBid.provider.contactName;
    contactEmail = winningBid.provider.contactEmail;
    turnaroundDays = winningBid.turnaroundDays;
    if (category === "LENDER" && winningBid.loanAmount) {
      feeSummary = `CA$${(winningBid.loanAmount / 1_000_000).toFixed(1)}M${
        winningBid.interestRate ? ` @ ${winningBid.interestRate.toFixed(2)}%` : ""
      }`;
    } else if (winningBid.feeAmount) {
      feeSummary = `CA$${winningBid.feeAmount.toLocaleString("en-CA")}`;
    }
  } else if (req.assignedFirmName) {
    assignmentSource = "EXTERNAL_ASSIGNED";
    firmName = req.assignedFirmName;
    contactName = req.assignedContactName ?? null;
    contactEmail = req.assignedContactEmail ?? null;
    if (req.targetBudget) {
      feeSummary = `CA$${req.targetBudget.toLocaleString("en-CA")} est.`;
    }
  } else if (req.invitations.length > 0 || req.bids.length > 0) {
    assignmentSource = "SOURCING";
  }

  // 2. Deliverables (custom overrides -> winning bid deliverables -> playbook defaults)
  const customDeliverables = parseJsonArray(req.assignedDeliverables);
  const bidDeliverables = winningBid ? parseJsonArray(winningBid.deliverables) : [];
  const deliverables =
    customDeliverables.length > 0
      ? customDeliverables
      : bidDeliverables.length > 0
        ? bidDeliverables
        : playbook.standardDeliverables;

  // Linked milestones
  const lowerFirm = firmName?.toLowerCase();
  const lowerRole = catMeta.shortLabel.toLowerCase();
  const linkedMilestones = project.milestones.filter((m) => {
    if (m.requirementId === req.id) return true;
    if (m.requirementId) return false;
    if (lowerFirm && m.ownerName.toLowerCase().includes(lowerFirm)) return true;
    if (
      m.phase === catMeta.phase &&
      (m.title.toLowerCase().includes(lowerRole) ||
        m.ownerName.toLowerCase().includes(lowerRole))
    ) {
      return true;
    }
    return false;
  });
  const completedMilestones = linkedMilestones.filter((m) => m.status === "COMPLETED").length;

  // 3. Full file checklist (excluding third-party consultant reports from Owner Upload obligations)
  const fullChecklist = getProviderFileChecklist(
    category,
    project.documents,
    project.defaultFileAccess || "DISCIPLINE_SCOPED",
    project.dealType
  );
  const fileChecklist = fullChecklist.filter(
    (item) => !THIRD_PARTY_OUTPUT_DOCS.has(item.meta.type)
  );
  const sharedFileCount = fileChecklist.filter((f) => f.state === "SHARED").length;
  const missingOrPendingFiles = fileChecklist.filter(
    (f) => f.state === "MISSING" || f.state === "REQUESTED"
  );
  const restrictedFiles = fileChecklist.filter((f) => f.state === "RESTRICTED");

  const openPeerRequests = project.interPartyRequests
    .filter(
      (r) =>
        r.status !== "FULFILLED" &&
        (r.fromCategory === category || r.toCategory === category)
    )
    .map((r) => ({
      id: r.id,
      subject: r.subject,
      fromName: r.fromName,
      toName: r.toName,
      status: r.status,
    }));

  const resolvePeerCheck = (depCat: ServiceCategory) => {
    const depReq = project.requirements.find((r) => r.category === depCat);
    const depDocPosted = project.documents.some(
      (d) =>
        d.sourceCategory === depCat &&
        (d.status === "PROVIDED" || d.status === "VERIFIED")
    );
    const depCompleted = depReq?.consultantProgress === "COMPLETED";
    const ready = depDocPosted || depCompleted;
    return {
      category: depCat,
      label: SERVICE_CATEGORIES[depCat]?.shortLabel ?? depCat,
      ready,
      statusLabel: ready
        ? "Deliverable ready"
        : depReq?.status === "AWARDED"
          ? "In progress"
          : "Not engaged yet",
    };
  };

  const upstreamChecks = playbook.upstreamDependencies
    .filter((depCat) => project.requirements.some((r) => r.category === depCat))
    .map(resolvePeerCheck);

  const downstreamSet = new Set<ServiceCategory>();
  for (const rule of INTERPARTY_ROUTING_RULES) {
    if (rule.sourceCategory === category) {
      for (const target of rule.targetCategories) {
        if (target !== category && project.requirements.some((r) => r.category === target)) {
          downstreamSet.add(target);
        }
      }
    }
  }
  const downstreamRoles = Array.from(downstreamSet);

  // Determine effective consultantProgress
  const rawProgress = (req.consultantProgress || "NOT_STARTED") as ConsultantProgressStatus;
  let consultantProgress: ConsultantProgressStatus = rawProgress;
  if (rawProgress === "NOT_STARTED") {
    if (linkedMilestones.length > 0 && completedMilestones === linkedMilestones.length) {
      consultantProgress = "COMPLETED";
    } else if (
      assignmentSource === "ARCHEON_AWARDED" ||
      assignmentSource === "EXTERNAL_ASSIGNED"
    ) {
      consultantProgress =
        missingOrPendingFiles.length > 0 || restrictedFiles.length > 0
          ? "WAITING_ON_INPUTS"
          : "IN_PROGRESS";
    }
  }

  // 4. Build Focused "Next Milestone" Two-Sided Deliverables Plan (Owner vs. Provider)
  const steps =
    playbook.milestoneSteps && playbook.milestoneSteps.length > 0
      ? playbook.milestoneSteps
      : buildFallbackSteps(category, playbook, fileChecklist);

  const nextOpenLinkedMs = linkedMilestones.find((m) => m.status !== "COMPLETED") ?? null;

  let activeStepIndex = 0;
  if (consultantProgress === "COMPLETED") {
    activeStepIndex = steps.length - 1;
  } else if (project.status === "CLOSING" || completedMilestones >= 2) {
    activeStepIndex = Math.min(steps.length - 1, 2);
  } else if (
    completedMilestones >= 1 ||
    (assignmentSource === "ARCHEON_AWARDED" && project.status === "DILIGENCE")
  ) {
    activeStepIndex = Math.min(steps.length - 1, 1);
  } else {
    activeStepIndex = 0;
  }

  const activeStep = steps[activeStepIndex] ?? steps[0];
  const providerChecklist = parseProviderRequestedChecklist(req.providerRequestedChecklist);

  // Match only the owner-supplied files relevant to THIS milestone step (respecting dealType)
  const checklistByType = new Map(fullChecklist.map((c) => [c.meta.type, c]));

  const resolveDocTypeChecklistItem = (dt: DocumentType): SuggestedDocChecklistItem | null => {
    const fromFull = checklistByType.get(dt);
    if (fromFull) return fromFull;
    const meta = DOCUMENT_TYPE_MAP[dt];
    if (!meta) return null;
    const matchingDoc = project.documents.find((d) => d.docType === dt);
    if (!matchingDoc) {
      return { meta, state: "MISSING", reasonHint: "Requested by service provider" };
    }
    if (matchingDoc.status === "REQUESTED") {
      return {
        meta,
        state: "REQUESTED",
        docId: matchingDoc.id,
        docTitle: matchingDoc.title,
        fileName: matchingDoc.fileName ?? null,
        reasonHint: "Requested — pending upload",
      };
    }
    return {
      meta,
      state: "SHARED",
      docId: matchingDoc.id,
      docTitle: matchingDoc.title,
      fileName: matchingDoc.fileName ?? null,
      reasonHint: `Shared with ${catMeta.shortLabel}`,
    };
  };

  let effectiveStepFiles: SuggestedDocChecklistItem[];
  if (providerChecklist) {
    effectiveStepFiles = providerChecklist.neededDocTypes
      .filter((dt) => !isServiceProviderUploadDoc(dt))
      .map(resolveDocTypeChecklistItem)
      .filter((x): x is SuggestedDocChecklistItem => Boolean(x));
  } else {
    const stepOwnerFiles: SuggestedDocChecklistItem[] = [];
    for (const dt of activeStep.ownerDocTypes) {
      const found = checklistByType.get(dt);
      if (found && !THIRD_PARTY_OUTPUT_DOCS.has(found.meta.type)) {
        stepOwnerFiles.push(found);
      }
    }
    // If dealType filtered out all step docs (e.g. dev vs stabilized), show top 3 owner files from checklist
    effectiveStepFiles = stepOwnerFiles.length > 0 ? stepOwnerFiles : fileChecklist.slice(0, 3);
  }

  // Resolve custom items requested by the service provider from the Project Owner
  const ownerCustomRequests: NextMilestoneActionPlan["ownerCustomRequests"] = [];
  if (providerChecklist) {
    for (const ci of providerChecklist.customItems) {
      if (ci.owner !== "PROJECT_OWNER") continue;
      const linked =
        (ci.docId && project.documents.find((d) => d.id === ci.docId)) ||
        project.documents.find(
          (d) => d.title.toLowerCase() === ci.title.toLowerCase()
        );
      const status =
        linked?.status === "VERIFIED"
          ? "VERIFIED"
          : linked?.status === "PROVIDED"
            ? "PROVIDED"
            : "REQUESTED";
      ownerCustomRequests.push({
        id: ci.id,
        title: ci.title,
        notes: ci.notes,
        docId: linked?.id ?? ci.docId ?? null,
        status,
      });
    }
  } else {
    // Also surface any ad-hoc REQUESTED docs explicitly directed to this category that aren't already represented
    const shownTypes = new Set(effectiveStepFiles.map((f) => f.meta.type));
    for (const doc of project.documents) {
      if (doc.status !== "REQUESTED") continue;
      const cats = parseJsonArray(doc.relevantCategories);
      if (!cats.includes(category)) continue;
      const isCatalogAlreadyShown =
        shownTypes.has(doc.docType as DocumentType) &&
        DOCUMENT_TYPE_MAP[doc.docType as DocumentType]?.label.toLowerCase() ===
          doc.title.toLowerCase();
      if (isCatalogAlreadyShown) continue;
      ownerCustomRequests.push({
        id: doc.id,
        title: doc.title,
        docId: doc.id,
        status: "REQUESTED",
      });
    }
  }

  const providerCustomItems: NextMilestoneActionPlan["providerCustomItems"] = (
    providerChecklist?.customItems ?? []
  )
    .filter((ci) => ci.owner === "SERVICE_PROVIDER")
    .map((ci) => ({
      id: ci.id,
      title: ci.title,
      notes: ci.notes,
      uploaded: project.documents.some(
        (d) =>
          (d.status === "PROVIDED" || d.status === "VERIFIED") &&
          d.title.toLowerCase() === ci.title.toLowerCase()
      ),
    }));

  const isEngaged =
    assignmentSource === "ARCHEON_AWARDED" || assignmentSource === "EXTERNAL_ASSIGNED";

  const allOwnerFilesReady =
    effectiveStepFiles.every((f) => f.state === "SHARED") &&
    ownerCustomRequests.every((c) => c.status !== "REQUESTED");

  const ownerActionItems: { label: string; done: boolean }[] = [];
  if (!isEngaged) {
    ownerActionItems.push({
      label:
        req.bids.length > 0
          ? `Review ${req.bids.length} bid${req.bids.length === 1 ? "" : "s"} & engage ${catMeta.shortLabel}`
          : `Engage / assign ${catMeta.shortLabel} for this milestone`,
      done: false,
    });
  }
  for (const actionLabel of activeStep.ownerDeliverables) {
    const done =
      consultantProgress === "COMPLETED" ||
      (isEngaged &&
        (effectiveStepFiles.length > 0 || ownerCustomRequests.length > 0) &&
        allOwnerFilesReady);
    ownerActionItems.push({ label: actionLabel, done });
  }

  const stepPeerDeps = (activeStep.peerDependencies ?? [])
    .filter((depCat) => project.requirements.some((r) => r.category === depCat))
    .map(resolvePeerCheck);

  const providerStepDeliverables = activeStep.providerDeliverables.map((label) => ({
    label,
    done: consultantProgress === "COMPLETED",
  }));

  // Build Service Provider Files to Upload (either provider-confirmed specialist reports OR milestone defaults)
  const providerFileSet = new Map<
    DocumentType,
    {
      docType: DocumentType;
      shortLabel: string;
      producerCategory: ServiceCategory;
      producerLabel: string;
      uploaded: boolean;
      fileName?: string | null;
    }
  >();

  if (providerChecklist) {
    for (const dt of providerChecklist.neededDocTypes) {
      const producerCat = SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES[dt];
      if (!producerCat) continue;
      const existing = project.documents.find(
        (d) => d.docType === dt && (d.status === "PROVIDED" || d.status === "VERIFIED")
      );
      providerFileSet.set(dt, {
        docType: dt,
        shortLabel: DOCUMENT_TYPE_MAP[dt]?.shortLabel ?? dt,
        producerCategory: producerCat,
        producerLabel: SERVICE_CATEGORIES[producerCat]?.shortLabel ?? producerCat,
        uploaded: Boolean(existing),
        fileName: existing?.fileName ?? null,
      });
    }
  } else {
    for (const [dtStr, producerCat] of Object.entries(
      SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES
    ) as [DocumentType, ServiceCategory][]) {
      const isOwnOutput = producerCat === category;
      const isStepPeerReport =
        (activeStep.peerDependencies ?? []).includes(producerCat) &&
        project.requirements.some((r) => r.category === producerCat);
      const isRelevantSpecialistReport =
        fullChecklist.some((fc) => fc.meta.type === dtStr) &&
        project.requirements.some((r) => r.category === producerCat);

      if (isOwnOutput || isStepPeerReport || (isRelevantSpecialistReport && activeStepIndex >= 1)) {
        const existing = project.documents.find(
          (d) => d.docType === dtStr && (d.status === "PROVIDED" || d.status === "VERIFIED")
        );
        providerFileSet.set(dtStr, {
          docType: dtStr,
          shortLabel: DOCUMENT_TYPE_MAP[dtStr]?.shortLabel ?? dtStr,
          producerCategory: producerCat,
          producerLabel: SERVICE_CATEGORIES[producerCat]?.shortLabel ?? producerCat,
          uploaded: Boolean(existing),
          fileName: existing?.fileName ?? null,
        });
      }
    }
  }
  const providerRequiredFiles = Array.from(providerFileSet.values());

  const notNeededLabels = (providerChecklist?.notNeededDocTypes ?? []).map(
    (dt) => DOCUMENT_TYPE_MAP[dt]?.shortLabel ?? dt
  );

  const nextMilestonePlan: NextMilestoneActionPlan = {
    milestoneTitle: nextOpenLinkedMs?.title || activeStep.milestoneTitle,
    milestoneDueDate: nextOpenLinkedMs?.dueDate || req.dueDate,
    milestoneStatus:
      consultantProgress === "COMPLETED"
        ? "COMPLETED"
        : nextOpenLinkedMs?.status ||
          (!allOwnerFilesReady ? "WAITING_ON_OWNER" : "IN_PROGRESS"),
    linkedMilestoneId: nextOpenLinkedMs?.id ?? null,
    stepNumber: activeStep.stepNumber,
    totalSteps: steps.length,
    ownerActionItems,
    ownerRequiredFiles: effectiveStepFiles,
    ownerCustomRequests,
    providerDeliverables: providerStepDeliverables,
    providerRequiredFiles,
    providerCustomItems,
    isProviderConfirmed: Boolean(providerChecklist),
    confirmedByFirm: providerChecklist?.sentByFirm ?? null,
    confirmedAt: providerChecklist?.sentAt ?? null,
    providerNote: providerChecklist?.note ?? null,
    notNeededLabels,
    peerDependencies: stepPeerDeps,
  };

  const stepMissingCount =
    effectiveStepFiles.filter((f) => f.state !== "SHARED").length +
    ownerCustomRequests.filter((c) => c.status === "REQUESTED").length;

  const needsAttention =
    consultantProgress !== "COMPLETED" &&
    (assignmentSource === "UNASSIGNED" ||
      consultantProgress === "WAITING_ON_INPUTS" ||
      stepMissingCount > 0 ||
      openPeerRequests.length > 0 ||
      linkedMilestones.some((m) => m.status === "BLOCKED"));

  return {
    requirementId: req.id,
    category,
    roleLabel: catMeta.shortLabel,
    roleDetailLabel: catMeta.detailLabel,
    title: req.title,
    scopeSummary: req.scopeSummary,
    priority: req.priority,
    requirementStatus: req.status,
    phase: catMeta.phase,
    phaseLabel: PHASE_LABELS[catMeta.phase],
    dueDate: req.dueDate,
    targetBudget: req.targetBudget,
    assignmentSource,
    firmName,
    contactName,
    contactEmail,
    feeSummary,
    turnaroundDays,
    invitationsCount: req.invitations.length,
    bidsCount: req.bids.length,
    whenNeeded: playbook.whenNeeded,
    downstreamRoles,
    deliverables,
    linkedMilestones: linkedMilestones.map((m) => ({
      id: m.id,
      title: m.title,
      status: m.status,
      dueDate: m.dueDate,
      ownerName: m.ownerName,
      notes: m.notes,
    })),
    completedMilestones,
    nextMilestonePlan,
    fileChecklist,
    sharedFileCount,
    missingOrPendingFiles,
    restrictedFiles,
    openPeerRequests,
    upstreamChecks,
    neededInputsNote: req.neededInputsNote ?? null,
    consultantProgress,
    needsAttention,
  };
}

/**
 * Computes a clean, compact two-sided Next Milestone summary + customizable
 * Needed/Not Needed checklist suggestions for a Service Provider in the Provider Portal.
 */
export function buildProviderNextMilestoneSummary(input: {
  category: ServiceCategory;
  dealType: string;
  projectStatus?: string;
  isEngaged: boolean;
  providerRequestedChecklist?: string | null;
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
  }[];
  defaultFileAccess: string;
  nextMilestone?: { title: string; dueDate: string; status: string } | null;
}) {
  const playbook = CONSULTANT_PLAYBOOK[input.category] ?? CONSULTANT_PLAYBOOK.LENDER;
  const fullRoleChecklist = getProviderFileChecklist(
    input.category,
    input.documents,
    input.defaultFileAccess,
    input.dealType
  );
  const ownerOnlyRoleChecklist = fullRoleChecklist.filter(
    (item) => !THIRD_PARTY_OUTPUT_DOCS.has(item.meta.type)
  );

  const steps =
    playbook.milestoneSteps && playbook.milestoneSteps.length > 0
      ? playbook.milestoneSteps
      : buildFallbackSteps(input.category, playbook, ownerOnlyRoleChecklist);

  const stepIdx = !input.isEngaged
    ? 0
    : input.projectStatus === "CLOSING"
      ? steps.length - 1
      : Math.min(steps.length - 1, 1);
  const step = steps[stepIdx] ?? steps[0];

  const byType = new Map(fullRoleChecklist.map((c) => [c.meta.type, c]));
  const stepDocs = step.ownerDocTypes
    .map((dt) => byType.get(dt))
    .filter((x): x is SuggestedDocChecklistItem => Boolean(x) && !THIRD_PARTY_OUTPUT_DOCS.has(x!.meta.type));
  const defaultStepOwnerFiles =
    stepDocs.length > 0 ? stepDocs : ownerOnlyRoleChecklist.slice(0, 3);
  const defaultStepOwnerSet = new Set(defaultStepOwnerFiles.map((f) => f.meta.type));

  const savedChecklist: ProviderRequestedChecklist | null = parseProviderRequestedChecklist(
    input.providerRequestedChecklist
  );
  const savedNeededSet = savedChecklist ? new Set(savedChecklist.neededDocTypes) : null;

  // Build full suggested catalog items for this role so the provider can check Needed / Not Needed
  const suggestedItems = fullRoleChecklist.map((item) => {
    const producerCat = SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES[item.meta.type];
    const isProviderOwned = Boolean(producerCat);
    const defaultNeeded = isProviderOwned
      ? producerCat === input.category ||
        (step.peerDependencies ?? []).includes(producerCat!)
      : defaultStepOwnerSet.has(item.meta.type);

    return {
      docType: item.meta.type,
      shortLabel: item.meta.shortLabel,
      description: item.meta.description,
      owner: (isProviderOwned ? "SERVICE_PROVIDER" : "PROJECT_OWNER") as
        | "PROJECT_OWNER"
        | "SERVICE_PROVIDER",
      producerLabel: producerCat
        ? SERVICE_CATEGORIES[producerCat]?.shortLabel ?? producerCat
        : null,
      defaultNeeded,
      checked: savedNeededSet ? savedNeededSet.has(item.meta.type) : defaultNeeded,
      uploaded: item.state === "SHARED",
    };
  });

  // Compute active owner files & provider files (respecting savedChecklist if sent!)
  const activeOwnerFiles = savedChecklist
    ? savedChecklist.neededDocTypes
        .filter((dt) => !isServiceProviderUploadDoc(dt))
        .map((dt) => {
          const found = byType.get(dt);
          return {
            docType: dt,
            shortLabel: DOCUMENT_TYPE_MAP[dt]?.shortLabel ?? dt,
            ready:
              found?.state === "SHARED" ||
              input.documents.some(
                (d) => d.docType === dt && (d.status === "PROVIDED" || d.status === "VERIFIED")
              ),
          };
        })
    : defaultStepOwnerFiles.map((f) => ({
        docType: f.meta.type,
        shortLabel: DOCUMENT_TYPE_MAP[f.meta.type]?.shortLabel ?? f.meta.shortLabel,
        ready: f.state === "SHARED",
      }));

  const activeProviderFiles: {
    docType: DocumentType;
    shortLabel: string;
    producerLabel: string;
    uploaded: boolean;
  }[] = [];

  if (savedChecklist) {
    for (const dt of savedChecklist.neededDocTypes) {
      const producerCat = SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES[dt];
      if (!producerCat) continue;
      const existing = input.documents.find(
        (d) => d.docType === dt && (d.status === "PROVIDED" || d.status === "VERIFIED")
      );
      activeProviderFiles.push({
        docType: dt,
        shortLabel: DOCUMENT_TYPE_MAP[dt]?.shortLabel ?? dt,
        producerLabel: SERVICE_CATEGORIES[producerCat]?.shortLabel ?? producerCat,
        uploaded: Boolean(existing),
      });
    }
  } else {
    for (const [dtStr, producerCat] of Object.entries(
      SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES
    ) as [DocumentType, ServiceCategory][]) {
      if (
        producerCat === input.category ||
        (step.peerDependencies ?? []).includes(producerCat)
      ) {
        const existing = input.documents.find(
          (d) => d.docType === dtStr && (d.status === "PROVIDED" || d.status === "VERIFIED")
        );
        activeProviderFiles.push({
          docType: dtStr,
          shortLabel: DOCUMENT_TYPE_MAP[dtStr]?.shortLabel ?? dtStr,
          producerLabel: SERVICE_CATEGORIES[producerCat]?.shortLabel ?? producerCat,
          uploaded: Boolean(existing),
        });
      }
    }
  }

  const ownerCustomRequests = (savedChecklist?.customItems ?? [])
    .filter((ci) => ci.owner === "PROJECT_OWNER")
    .map((ci) => {
      const linked =
        (ci.docId && input.documents.find((d) => d.id === ci.docId)) ||
        input.documents.find((d) => d.title.toLowerCase() === ci.title.toLowerCase());
      return {
        id: ci.id,
        title: ci.title,
        notes: ci.notes,
        ready: linked?.status === "PROVIDED" || linked?.status === "VERIFIED",
      };
    });

  const providerCustomItems = (savedChecklist?.customItems ?? [])
    .filter((ci) => ci.owner === "SERVICE_PROVIDER")
    .map((ci) => ({
      id: ci.id,
      title: ci.title,
      notes: ci.notes,
      uploaded: input.documents.some(
        (d) =>
          (d.status === "PROVIDED" || d.status === "VERIFIED") &&
          d.title.toLowerCase() === ci.title.toLowerCase()
      ),
    }));

  return {
    milestoneTitle: input.nextMilestone?.title || step.milestoneTitle,
    milestoneDueDate: input.nextMilestone?.dueDate || null,
    stepLabel: `Step ${step.stepNumber} of ${steps.length}`,
    isProviderConfirmed: Boolean(savedChecklist),
    confirmedByFirm: savedChecklist?.sentByFirm ?? null,
    confirmedAt: savedChecklist?.sentAt ?? null,
    providerNote: savedChecklist?.note ?? null,
    notNeededLabels: (savedChecklist?.notNeededDocTypes ?? []).map(
      (dt) => DOCUMENT_TYPE_MAP[dt]?.shortLabel ?? dt
    ),
    ownerFiles: activeOwnerFiles,
    ownerCustomRequests,
    ownerDeliverables: step.ownerDeliverables.map((label) => ({
      label,
      ready: input.isEngaged && activeOwnerFiles.every((f) => f.ready),
    })),
    providerDeliverables: step.providerDeliverables,
    providerFiles: activeProviderFiles,
    providerCustomItems,
    suggestedItems,
    savedChecklist,
  };
}


