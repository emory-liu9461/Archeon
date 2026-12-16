import {
  PHASE_LABELS,
  SERVICE_CATEGORIES,
  parseJsonArray,
  type MilestonePhase,
  type ServiceCategory,
} from "./constants";
import {
  getProviderFileChecklist,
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

export interface ConsultantPlaybookEntry {
  whenNeeded: string;
  standardDeliverables: string[];
  upstreamDependencies: ServiceCategory[];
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
  },
  MORTGAGE_BROKER: {
    whenNeeded: "Financing sourcing stage to run competitive lender bids & CMHC packaging",
    standardDeliverables: [
      "Debt Financing Memorandum & Underwriting Model",
      "Lender Quote Comparison Matrix",
      "Selected Lender Term Sheet Negotiation",
    ],
    upstreamDependencies: ["APPRAISER"],
  },
  EQUITY_RAISER: {
    whenNeeded: "Capitalization stage prior to firm APS waiver or construction start",
    standardDeliverables: [
      "Confidential Offering Memorandum (OM) & Investor Deck",
      "JV / LP Capital Commitments & Subscription Agreements",
      "EMD KYC / Suitability Compliance & Equity Closing",
    ],
    upstreamDependencies: ["LEGAL_COUNSEL", "TAX_ADVISOR", "APPRAISER"],
  },
  LEGAL_COUNSEL: {
    whenNeeded: "From APS / LOI review through diligence, security docs & closing registration",
    standardDeliverables: [
      "APS Review, Title & Off-Title Requisition Letter",
      "Borrower LP / Corporate & Loan Security Documentation",
      "Closing Statement of Adjustments & Land Title Registration",
    ],
    upstreamDependencies: ["TITLE_ESCROW", "SURVEYOR", "LENDER"],
  },
  APPRAISER: {
    whenNeeded: "Mid-diligence so lender can lock final LTV and financing commitment",
    standardDeliverables: [
      "AACI / CUSPAP Market Valuation Report (As-Is / As-Complete)",
      "Rent & Cap Rate Comparables Schedule",
      "Lender Reliance Letter",
    ],
    upstreamDependencies: ["PLANNER"],
  },
  ENVIRONMENTAL: {
    whenNeeded: "Early diligence to clear site contamination risk before waiving conditions",
    standardDeliverables: [
      "CSA Z768 Phase I Environmental Site Assessment",
      "Phase II Soil/Groundwater Sampling or RSC Filing (if triggered)",
      "Lender & Owner Reliance Letter",
    ],
    upstreamDependencies: [],
  },
  ENGINEERING_PCA: {
    whenNeeded: "Physical diligence window prior to APS condition waiver & lender sign-off",
    standardDeliverables: [
      "ASTM E2018 Property Condition Assessment (PCA)",
      "10-Year Capital Reserve & Immediate Repairs Schedule",
      "Building Envelope / Roof Inspection Summary",
    ],
    upstreamDependencies: [],
  },
  PLANNER: {
    whenNeeded: "Pre-development & entitlements before permit drawings and construction debt",
    standardDeliverables: [
      "Planning Rationale & Official Plan / Zoning Conformity Memo",
      "OPA / ZBA / Site Plan Approval (SPA) Submission Package",
      "Municipal Zoning Approval Notes & Conditions",
    ],
    upstreamDependencies: ["SURVEYOR", "ARCHITECT", "TRAFFIC_CONSULTANT"],
  },
  TITLE_ESCROW: {
    whenNeeded: "Pre-closing once legal title search and lender instructions are issued",
    standardDeliverables: [
      "Commercial Owner & Lender Title Insurance Commitment",
      "Zoning & Survey Alternative Endorsements",
      "Gap Coverage & Closing Escrow Release",
    ],
    upstreamDependencies: ["LEGAL_COUNSEL", "SURVEYOR"],
  },
  SURVEYOR: {
    whenNeeded: "Project kickoff so architects, planners, and lawyers work off verified boundaries",
    standardDeliverables: [
      "OLS / BCLS Reference Plan or Real Property Report (RPR)",
      "Topographic & Boundary Survey (CAD / PDF)",
      "Easement & Encroachment Verification",
    ],
    upstreamDependencies: [],
  },
  INSURANCE: {
    whenNeeded: "2–3 weeks prior to closing or construction mobilization for lender COI clearance",
    standardDeliverables: [
      "Property / Builder's Risk & CGL Coverage Binder",
      "Certificate of Insurance (COI) Naming Lender as Loss Payee",
      "Replacement Cost & Loss-Run Underwriting Summary",
    ],
    upstreamDependencies: ["LENDER"],
  },
  ARCHITECT: {
    whenNeeded: "Feasibility massing through Site Plan Approval (SPA), Building Permit & tender",
    standardDeliverables: [
      "Concept Massing, GFA & Unit Yield Study",
      "DP / SPA & Building Permit Drawing Set (IFC)",
      "Contract Administration & Occupancy Sign-Off",
    ],
    upstreamDependencies: ["SURVEYOR", "PLANNER"],
  },
  COST_CONSULTANT: {
    whenNeeded: "Pre-construction budget validation and monthly lender draw certifications",
    standardDeliverables: [
      "CIQS Class B / Class A Independent Cost Report",
      "Hard-Cost Contingency & CCDC Contract Audit",
      "Monthly Construction Progress & Draw Certificates",
    ],
    upstreamDependencies: ["ARCHITECT", "GENERAL_CONTRACTOR"],
  },
  TAX_ADVISOR: {
    whenNeeded: "Prior to closing structure lock-in for LP setup, GST/HST, and LTT optimization",
    standardDeliverables: [
      "Acquisition / LP Tax Structuring Memo",
      "GST/HST & Provincial Land Transfer Tax (LTT) Filing Plan",
      "Property Tax Assessment & Capital Gains Review",
    ],
    upstreamDependencies: ["LEGAL_COUNSEL"],
  },
  PROPERTY_MANAGER: {
    whenNeeded: "Onboarding ahead of closing and ongoing operations, leasing & reporting",
    standardDeliverables: [
      "Verified Rent Roll, Lease Abstracts & Operating Budget",
      "Monthly Owner Statements, Utility & Tax Bill Administration",
      "Tenant Onboarding & Preventative Maintenance Plan",
    ],
    upstreamDependencies: ["LEGAL_COUNSEL"],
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

  // What is needed for them to complete their work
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

  // Linked milestones: explicitly linked to requirementId, OR owned by this firm / matching this discipline in its phase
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

  // 3. What is needed for them to complete their work?
  const fileChecklist = getProviderFileChecklist(
    category,
    project.documents,
    project.defaultFileAccess || "DISCIPLINE_SCOPED",
    project.dealType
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

  // Check upstream consultant prerequisites that are actually active on this project
  const upstreamChecks = playbook.upstreamDependencies
    .filter((depCat) => project.requirements.some((r) => r.category === depCat))
    .map((depCat) => {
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
    });

  // Downstream roles that rely on this consultant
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
    if (
      linkedMilestones.length > 0 &&
      completedMilestones === linkedMilestones.length
    ) {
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

  const needsAttention =
    consultantProgress !== "COMPLETED" &&
    (assignmentSource === "UNASSIGNED" ||
      consultantProgress === "WAITING_ON_INPUTS" ||
      missingOrPendingFiles.length > 0 ||
      restrictedFiles.length > 0 ||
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
