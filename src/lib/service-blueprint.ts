import {
  AssetClass,
  DealType,
  MilestonePhase,
  SERVICE_CATEGORIES,
  ServiceCategory,
} from "./constants";

export interface BlueprintRequirement {
  category: ServiceCategory;
  title: string;
  priority: "REQUIRED" | "RECOMMENDED" | "OPTIONAL";
  scopeSummary: string;
  targetBudget: number | null;
  daysBeforeClose: number;
  selectedByDefault: boolean;
}

export interface BlueprintInput {
  dealType: DealType;
  assetClass: AssetClass;
  region?: string;
  purchasePrice: number;
  loanAmount: number;
  specialFlags: string[];
}

export function generateServiceBlueprint(input: BlueprintInput): BlueprintRequirement[] {
  const { dealType, assetClass, region = "ON", purchasePrice, loanAmount, specialFlags } = input;
  const hasFlag = (flag: string) => specialFlags.includes(flag);
  const priceScale = Math.max(1, Math.min(4, purchasePrice / 15_000_000));

  const items: BlueprintRequirement[] = [];
  const add = (req: BlueprintRequirement) => {
    if (!items.some((existing) => existing.category === req.category)) {
      items.push(req);
    }
  };

  const surveyLabel =
    region === "ON"
      ? "Ontario Reference Plan / OLS Boundary Survey"
      : region === "BC"
        ? "BCLS Site & Strata Plan Survey"
        : region === "QC"
          ? "Certificate of Location (Certificat de localisation)"
          : "Real Property Report (RPR) & Legal Survey";

  const legalRegionLabel =
    region === "QC" ? "Quebec Civil Code & Notary / Commercial Counsel" : "Canadian Commercial Acquisition & Financing Counsel";

  if (dealType === "ACQUISITION") {
    if (loanAmount > 0) {
      add({
        category: "LENDER",
        title: hasFlag("CMHC_MLI_SELECT")
          ? "CMHC MLI Select / Senior Acquisition Debt"
          : "Senior Commercial Acquisition Debt (Schedule I / LifeCo)",
        priority: "REQUIRED",
        scopeSummary: `Competitive term sheets for senior financing on ${assetClass.toLowerCase().replace("_", " ")} acquisition. Include indicative GoC/CMB/CORRA spread, LTV, amortization, recourse, and closing timeline.`,
        targetBudget: null,
        daysBeforeClose: 35,
        selectedByDefault: true,
      });
    }

    add({
      category: "LEGAL_COUNSEL",
      title: legalRegionLabel,
      priority: "REQUIRED",
      scopeSummary:
        "APS review and negotiation, title and municipal off-title requisitions, LP/bare-trust structuring, LTT/PTT planning, and senior mortgage documentation.",
      targetBudget: Math.round((26000 * priceScale) / 1000) * 1000,
      daysBeforeClose: 5,
      selectedByDefault: true,
    });

    add({
      category: "APPRAISER",
      title: "Lender-Compliant Commercial Appraisal (AACI / CUSPAP)",
      priority: "REQUIRED",
      scopeSummary:
        "Full narrative AACI / CUSPAP valuation establishing As-Is Market Value and Stabilized Value on Schedule I / CMHC approved lender panels.",
      targetBudget: Math.round((9500 * Math.sqrt(priceScale)) / 500) * 500,
      daysBeforeClose: 25,
      selectedByDefault: true,
    });

    add({
      category: "ENVIRONMENTAL",
      title: hasFlag("ENVIRONMENTAL_HISTORY")
        ? "CSA Z768 Phase I & Targeted Z769 Phase II ESA"
        : "Environmental Site Assessment (CSA Z768 Phase I ESA)",
      priority: "REQUIRED",
      scopeSummary: hasFlag("ENVIRONMENTAL_HISTORY")
        ? "Comprehensive CSA Z768 Phase I ESA with contingency scope for Phase II borehole/groundwater sampling and provincial Record of Site Condition (RSC) review."
        : "Standard CSA Z768 Phase I ESA including ERIS archival sweep and dual reliance letters for sponsor and senior lender.",
      targetBudget: hasFlag("ENVIRONMENTAL_HISTORY") ? 19500 : 5800,
      daysBeforeClose: 28,
      selectedByDefault: true,
    });

    add({
      category: "ENGINEERING_PCA",
      title: hasFlag("CMHC_MLI_SELECT")
        ? "Property Condition Assessment (PCA) & CMHC Energy Model"
        : "Property Condition Assessment (PCA) & 10-Yr CapEx Audit",
      priority: "REQUIRED",
      scopeSummary: hasFlag("CMHC_MLI_SELECT")
        ? "ASTM E2018 physical inspection covering envelope, roof, and MEP systems plus CMHC MLI Select energy efficiency modeling."
        : "ASTM E2018 physical inspection covering building envelope, roof, MEP systems, life safety, immediate repairs, and 10-year capital reserve schedule.",
      targetBudget: Math.round((8500 * Math.sqrt(priceScale)) / 500) * 500,
      daysBeforeClose: 25,
      selectedByDefault: true,
    });

    add({
      category: "TITLE_ESCROW",
      title: "Commercial Title Insurance & Zoning Endorsements",
      priority: "REQUIRED",
      scopeSummary:
        "Owner and lender commercial title policies with gap coverage, municipal zoning endorsement, and survey-alternative coverage.",
      targetBudget: Math.round((13000 * priceScale) / 500) * 500,
      daysBeforeClose: 10,
      selectedByDefault: true,
    });

    add({
      category: "SURVEYOR",
      title: surveyLabel,
      priority: "RECOMMENDED",
      scopeSummary: `Updated ${surveyLabel} confirming legal boundaries, easements, encroachments, and setback compliance.`,
      targetBudget: 9500,
      daysBeforeClose: 20,
      selectedByDefault: true,
    });

    add({
      category: "INSURANCE",
      title: "Commercial Property & Liability Insurance Placement",
      priority: "REQUIRED",
      scopeSummary:
        "Replacement cost property, commercial general liability, loss of rental income, and lender-compliant Certificate of Insurance (COI).",
      targetBudget: 4500,
      daysBeforeClose: 12,
      selectedByDefault: true,
    });
  } else if (dealType === "GROUND_UP_DEVELOPMENT") {
    add({
      category: "LENDER",
      title: "Senior Construction Financing Facility (LTC)",
      priority: "REQUIRED",
      scopeSummary:
        "Canadian construction loan term sheets detailing LTC, interest reserve, CCDC draw mechanics, cost-overrun guarantee, and CMHC takeout pathway.",
      targetBudget: null,
      daysBeforeClose: 45,
      selectedByDefault: true,
    });

    add({
      category: "PLANNER",
      title: "Land Use, Zoning & Municipal Entitlement Planner (RPP)",
      priority: "REQUIRED",
      scopeSummary:
        "Official Plan / Zoning By-Law Amendment (OPA/ZBA), Site Plan Approval (SPA) or Development Permit strategy, and municipal staff pre-consultation.",
      targetBudget: Math.round((42000 * priceScale) / 1000) * 1000,
      daysBeforeClose: 60,
      selectedByDefault: true,
    });

    add({
      category: "ARCHITECT",
      title: "Design Architect & Massing Feasibility",
      priority: "REQUIRED",
      scopeSummary:
        "Site massing, FSR/GFA optimization, DP/SPA architectural drawings, and structural/energy code coordination.",
      targetBudget: Math.round((110000 * priceScale) / 5000) * 5000,
      daysBeforeClose: 50,
      selectedByDefault: true,
    });

    add({
      category: "COST_CONSULTANT",
      title: "Quantity Surveyor / Lender Project Monitor (PQS)",
      priority: "REQUIRED",
      scopeSummary:
        "CIQS-certified Class B/A construction budget review, CCDC contract audit, contingency verification, and monthly lender draw certifications.",
      targetBudget: 29500,
      daysBeforeClose: 30,
      selectedByDefault: true,
    });

    add({
      category: "LEGAL_COUNSEL",
      title: "Development, Construction & Finance Counsel",
      priority: "REQUIRED",
      scopeSummary:
        "Land assembly, CCDC 2/5B construction contracts, municipal housing/section 37 agreements, and construction loan security.",
      targetBudget: Math.round((38000 * priceScale) / 1000) * 1000,
      daysBeforeClose: 10,
      selectedByDefault: true,
    });

    add({
      category: "ENVIRONMENTAL",
      title: "CSA Z768/Z769 Environmental & Geotechnical Assessment",
      priority: "REQUIRED",
      scopeSummary:
        "Phase I/II ESA, geotechnical soil-bearing investigation, and provincial Record of Site Condition (RSC) / remediation roadmap.",
      targetBudget: 24000,
      daysBeforeClose: 40,
      selectedByDefault: true,
    });

    add({
      category: "APPRAISER",
      title: "As-Is & As-Complete Development Appraisal (AACI / CUSPAP)",
      priority: "REQUIRED",
      scopeSummary:
        "Full AACI narrative appraisal covering residual land value, lease-up absorption, projected stabilized NOI, and As-Complete market value.",
      targetBudget: 13500,
      daysBeforeClose: 30,
      selectedByDefault: true,
    });

    add({
      category: "INSURANCE",
      title: "Course-of-Construction (Builder's Risk) & Wrap-Up Liability",
      priority: "REQUIRED",
      scopeSummary:
        "COC / Builder's Risk, wrap-up commercial general liability, delay-in-startup, and construction lender COI placement.",
      targetBudget: 7500,
      daysBeforeClose: 14,
      selectedByDefault: true,
    });
  } else if (dealType === "VALUE_ADD_REHAB") {
    add({
      category: "LENDER",
      title: "Bridge / Value-Add Debt Facility (with CapEx Holdback)",
      priority: "REQUIRED",
      scopeSummary:
        "Transitional Canadian bridge financing covering acquisition plus future-funding CapEx/TI holdback, IO period, and CMHC/permanent takeout flexibility.",
      targetBudget: null,
      daysBeforeClose: 30,
      selectedByDefault: true,
    });

    add({
      category: "LEGAL_COUNSEL",
      title: "Acquisition, Bridge Finance & Commercial Leasing Counsel",
      priority: "REQUIRED",
      scopeSummary:
        "APS, bridge mortgage negotiation, CCDC renovation contracts, heritage easements, and institutional commercial lease templates.",
      targetBudget: Math.round((28000 * priceScale) / 1000) * 1000,
      daysBeforeClose: 7,
      selectedByDefault: true,
    });

    add({
      category: "ENGINEERING_PCA",
      title: "PCA, Structural Review & CapEx Scope Validation",
      priority: "REQUIRED",
      scopeSummary:
        "Deep-dive structural, MEP, and building envelope assessment validating renovation budget and Ontario/BC/Quebec building code upgrade triggers.",
      targetBudget: 14500,
      daysBeforeClose: 25,
      selectedByDefault: true,
    });

    add({
      category: "APPRAISER",
      title: "As-Is & As-Stabilized Appraisal (AACI / CUSPAP)",
      priority: "REQUIRED",
      scopeSummary:
        "Dual-value AACI appraisal underwriting in-place cash flow and post-repositioning stabilized rent roll.",
      targetBudget: 11000,
      daysBeforeClose: 25,
      selectedByDefault: true,
    });

    add({
      category: "ARCHITECT",
      title: "Adaptive Reuse & Interior Repositioning Architect",
      priority: "RECOMMENDED",
      scopeSummary:
        "Repositioning design, lobby & amenity upgrades, heritage compliance, and municipal building permit submission.",
      targetBudget: 48000,
      daysBeforeClose: 30,
      selectedByDefault: true,
    });

    add({
      category: "ENVIRONMENTAL",
      title: "CSA Phase I ESA & Designated Substance Survey (DSS)",
      priority: "REQUIRED",
      scopeSummary:
        "CSA Z768 Phase I ESA plus mandatory pre-renovation Designated Substance Survey (asbestos, lead, silica) required prior to interior demolition.",
      targetBudget: 9200,
      daysBeforeClose: 25,
      selectedByDefault: true,
    });

    add({
      category: "COST_CONSULTANT",
      title: "CapEx Budget Validation & Draw Monitor (PQS)",
      priority: "RECOMMENDED",
      scopeSummary:
        "Review contractor tender pricing, validate CapEx contingency for bridge lender, and certify monthly holdback draws.",
      targetBudget: 16500,
      daysBeforeClose: 20,
      selectedByDefault: false,
    });
  } else if (dealType === "REFINANCE") {
    add({
      category: "LENDER",
      title: hasFlag("CMHC_MLI_SELECT")
        ? "CMHC MLI Select Insured Permanent Refinance"
        : "Permanent Commercial Refinance Debt (LifeCo / Schedule I)",
      priority: "REQUIRED",
      scopeSummary:
        "Long-term fixed or floating permanent debt quotes optimizing proceeds, 40–50 yr CMHC amortization (if eligible), DSCR sizing, and rate-lock timing.",
      targetBudget: null,
      daysBeforeClose: 35,
      selectedByDefault: true,
    });

    add({
      category: "APPRAISER",
      title: "Refinance Valuation Appraisal (AACI / CUSPAP)",
      priority: "REQUIRED",
      scopeSummary:
        "Current market value AACI narrative appraisal confirming LTV and debt service coverage for incoming permanent lender.",
      targetBudget: 8500,
      daysBeforeClose: 25,
      selectedByDefault: true,
    });

    add({
      category: "LEGAL_COUNSEL",
      title: "Borrower Refinance & Mortgage Assignment Counsel",
      priority: "REQUIRED",
      scopeSummary:
        "Commitment review, borrower enforceability opinion, outgoing mortgage discharge or assignment, and funding execution.",
      targetBudget: 18000,
      daysBeforeClose: 7,
      selectedByDefault: true,
    });

    add({
      category: "TITLE_ESCROW",
      title: "Lender Commercial Title Policy",
      priority: "REQUIRED",
      scopeSummary: "Updated title search, lender commercial title insurance policy, and payout coordination.",
      targetBudget: 9500,
      daysBeforeClose: 10,
      selectedByDefault: true,
    });

    add({
      category: "ENVIRONMENTAL",
      title: "CSA Z768 Environmental Update / Reliance",
      priority: "RECOMMENDED",
      scopeSummary: "Phase I ESA update or fresh reliance letter meeting incoming Canadian lender environmental standards.",
      targetBudget: 4500,
      daysBeforeClose: 25,
      selectedByDefault: true,
    });
  } else {
    // DISPOSITION
    add({
      category: "LEGAL_COUNSEL",
      title: "Disposition & Vendor Commercial Counsel",
      priority: "REQUIRED",
      scopeSummary:
        "Drafting vendor APS, dataroom legal disclosures, tenant estoppel review, and closing conveyance.",
      targetBudget: 24000,
      daysBeforeClose: 7,
      selectedByDefault: true,
    });

    add({
      category: "ENGINEERING_PCA",
      title: "Vendor Pre-Sale Engineering & PCA Package",
      priority: "RECOMMENDED",
      scopeSummary: "Seller-commissioned ASTM E2018 PCA to eliminate price retrades during buyer due diligence.",
      targetBudget: 8000,
      daysBeforeClose: 45,
      selectedByDefault: true,
    });

    add({
      category: "ENVIRONMENTAL",
      title: "Vendor Pre-Sale CSA Z768 Phase I ESA",
      priority: "RECOMMENDED",
      scopeSummary: "Clean Phase I ESA prepared upfront with transferable reliance letters for shortlisted buyers.",
      targetBudget: 5200,
      daysBeforeClose: 45,
      selectedByDefault: true,
    });

    add({
      category: "TAX_ADVISOR",
      title: "Canadian Disposition Tax, GST/HST & Capital Gains Advisor",
      priority: "REQUIRED",
      scopeSummary:
        "Capital gains, recapture of CCA, GST/HST election structuring, and LP distribution waterfall tax modeling.",
      targetBudget: 14000,
      daysBeforeClose: 30,
      selectedByDefault: true,
    });
  }

  // Additional recommended technical & execution consultants by deal profile
  if (dealType === "GROUND_UP_DEVELOPMENT") {
    add({
      category: "TRAFFIC_CONSULTANT",
      title: "Transportation & Traffic Impact Study (TIS)",
      priority: "RECOMMENDED",
      scopeSummary:
        "Municipal Traffic Impact Study, parking ratio justification, site access geometry, and loading turning templates for rezoning/SPA.",
      targetBudget: 18500,
      daysBeforeClose: 45,
      selectedByDefault: false,
    });
    add({
      category: "CIVIL_ENGINEER",
      title: "Functional Servicing & Stormwater Management (SWM)",
      priority: "RECOMMENDED",
      scopeSummary:
        "Municipal water/sanitary capacity verification, Stormwater Management (SWM) report, and site grading plan.",
      targetBudget: 24000,
      daysBeforeClose: 45,
      selectedByDefault: false,
    });
    add({
      category: "GEOTECHNICAL",
      title: "Geotechnical & Hydrogeology Investigation",
      priority: "RECOMMENDED",
      scopeSummary:
        "Borehole soil testing, foundation bearing capacity, excavation shoring design, and dewatering review.",
      targetBudget: 21000,
      daysBeforeClose: 40,
      selectedByDefault: false,
    });
    add({
      category: "ENERGY_CONSULTANT",
      title: "Energy Modelling & Green Building Code Compliance",
      priority: "RECOMMENDED",
      scopeSummary:
        "Whole-building energy model for CMHC MLI Select points, Toronto Green Standard, or BC Energy Step Code compliance.",
      targetBudget: 14500,
      daysBeforeClose: 35,
      selectedByDefault: false,
    });
    add({
      category: "GENERAL_CONTRACTOR",
      title: "Pre-Construction Pricing & CCDC Construction Manager",
      priority: "OPTIONAL",
      scopeSummary:
        "Class B/A trade tender validation, constructability review, and CCDC 5B / CCDC 2 construction management proposal.",
      targetBudget: null,
      daysBeforeClose: 30,
      selectedByDefault: false,
    });
  }

  if (dealType === "VALUE_ADD_REHAB" || dealType === "DISPOSITION") {
    add({
      category: "COMMERCIAL_BROKER",
      title:
        dealType === "DISPOSITION"
          ? "Commercial Investment Sales Brokerage"
          : "Commercial Leasing & Repositioning Agent",
      priority: "RECOMMENDED",
      scopeSummary:
        dealType === "DISPOSITION"
          ? "Broker Opinion of Value (BOV), Offering Memorandum preparation, and institutional buyer marketing."
          : "Post-rehab tenant marketing, commercial lease-up strategy, and market net-rent benchmarking.",
      targetBudget: null,
      daysBeforeClose: 25,
      selectedByDefault: false,
    });
  }

  // Flag-driven additions
  if (hasFlag("CMHC_MLI_SELECT")) {
    add({
      category: "ENERGY_CONSULTANT",
      title: "CMHC MLI Select Energy Efficiency & Decarbonization Audit",
      priority: "RECOMMENDED",
      scopeSummary:
        "ASHRAE / Hot2000 energy modelling and greenhouse-gas reduction verification to qualify for 50–100 CMHC MLI Select points.",
      targetBudget: 12500,
      daysBeforeClose: 28,
      selectedByDefault: true,
    });
  }

  if (hasFlag("REZONING_REQUIRED")) {
    add({
      category: "PLANNER",
      title: "Zoning & Municipal Entitlement Planner (RPP)",
      priority: "REQUIRED",
      scopeSummary:
        "Entitlement risk review, OPA/ZBA or Development Permit strategy, and municipal planner pre-consultation.",
      targetBudget: 26000,
      daysBeforeClose: 35,
      selectedByDefault: true,
    });
    add({
      category: "TRAFFIC_CONSULTANT",
      title: "Rezoning Traffic Impact & Parking Study",
      priority: "RECOMMENDED",
      scopeSummary:
        "Trip generation analysis, parking reduction justification, and municipal transportation sign-off.",
      targetBudget: 16500,
      daysBeforeClose: 35,
      selectedByDefault: false,
    });
  }

  if (hasFlag("HERITAGE_OR_CONVERSION")) {
    add({
      category: "ARCHITECT",
      title: "Heritage & Adaptive Reuse Architect",
      priority: "REQUIRED",
      scopeSummary: "Heritage impact assessment, facade preservation strategy, and interior conversion permit drawings.",
      targetBudget: 45000,
      daysBeforeClose: 30,
      selectedByDefault: true,
    });
    add({
      category: "HERITAGE_CONSULTANT",
      title: "Heritage Impact Assessment (HIA) & Conservation Plan",
      priority: "RECOMMENDED",
      scopeSummary:
        "CAHP-certified Heritage Impact Assessment, municipal heritage board submission, and facade conservation spec.",
      targetBudget: 18000,
      daysBeforeClose: 30,
      selectedByDefault: false,
    });
  }

  if (hasFlag("SYNDICATED_LP_TAX")) {
    add({
      category: "TAX_ADVISOR",
      title: "Canadian LP / Bare-Trust, GST/HST & LTT Tax Advisor",
      priority: "REQUIRED",
      scopeSummary:
        "Limited partnership / nominee structuring, provincial Land Transfer Tax (LTT/PTT) analysis, and GST/HST self-assessment compliance.",
      targetBudget: 16500,
      daysBeforeClose: 25,
      selectedByDefault: true,
    });
    add({
      category: "EQUITY_RAISER",
      title: "JV Equity Placement & LP Syndication Advisor (EMD)",
      priority: "RECOMMENDED",
      scopeSummary:
        "Institutional JV equity, preferred equity, or accredited Canadian LP syndication via registered Exempt Market Dealer (EMD).",
      targetBudget: null,
      daysBeforeClose: 35,
      selectedByDefault: false,
    });
  }

  return items;
}

export function getDefaultMilestonesForCategory(
  category: ServiceCategory,
  providerName: string,
  targetCloseDate: Date
): { title: string; phase: MilestonePhase; ownerName: string; dueDate: Date; notes: string }[] {
  const phase = SERVICE_CATEGORIES[category]?.phase ?? "CLOSING";
  const offset = (daysBefore: number) => {
    const d = new Date(targetCloseDate);
    d.setDate(d.getDate() - daysBefore);
    return d;
  };

  switch (category) {
    case "LENDER":
      return [
        {
          title: "Execute Binding Term Sheet & Spread/Rate Lock",
          phase,
          ownerName: providerName,
          dueDate: offset(30),
          notes: "Confirm final loan sizing, GoC/CMB/CORRA rate lock mechanics, and good-faith deposit.",
        },
        {
          title: "Credit Committee Approval & Commitment Letter",
          phase,
          ownerName: providerName,
          dueDate: offset(14),
          notes: "Cleared third-party reports (AACI Appraisal, CSA ESA, PCA) and CMHC COI if applicable.",
        },
        {
          title: "Mortgage Funding & Closing Wire Authorization",
          phase: "CLOSING",
          ownerName: providerName,
          dueDate: offset(1),
          notes: "Final funding memo signed and funds staged with borrower/lender counsel.",
        },
      ];
    case "LEGAL_COUNSEL":
      return [
        {
          title: "APS & Municipal Title Requisitions Cleared",
          phase,
          ownerName: providerName,
          dueDate: offset(21),
          notes: "Complete off-title searches, tenant estoppel review, and zoning compliance confirmation.",
        },
        {
          title: "Mortgage Security & Closing Documents Finalized",
          phase,
          ownerName: providerName,
          dueDate: offset(5),
          notes: "Borrower enforceability opinion, charge/mortgage registration, and closing agenda signed off.",
        },
      ];
    case "APPRAISER":
      return [
        {
          title: "Site Inspection & Rent Roll Verification",
          phase,
          ownerName: providerName,
          dueDate: offset(32),
          notes: "Physical walkthrough and local Canadian market comparable data verification.",
        },
        {
          title: "Deliver Final AACI / CUSPAP Appraisal & Lender Reliance",
          phase,
          ownerName: providerName,
          dueDate: offset(18),
          notes: "Final valuation report plus reliance letter addressed to selected senior lender / CMHC.",
        },
      ];
    case "ENVIRONMENTAL":
      return [
        {
          title: "Deliver CSA Z768 Phase I ESA Report & Lender Reliance",
          phase,
          ownerName: providerName,
          dueDate: offset(22),
          notes: "Confirm no Areas of Potential Environmental Concern (APECs) or deliver Phase II mitigation plan.",
        },
      ];
    case "ENGINEERING_PCA":
      return [
        {
          title: "Deliver ASTM E2018 PCA & 10-Yr Capital Reserve Table",
          phase,
          ownerName: providerName,
          dueDate: offset(20),
          notes: "Immediate repairs schedule, envelope findings, and CMHC/lender reserve sizing finalized.",
        },
      ];
    case "PLANNER":
      return [
        {
          title: "Zoning Compliance & Municipal Entitlement Memo",
          phase,
          ownerName: providerName,
          dueDate: offset(28),
          notes: "Verify permitted FSR/GFA, height, parking ratios, and municipal approval timeline.",
        },
      ];
    case "TITLE_ESCROW":
      return [
        {
          title: "Issue Pro-Forma Lender & Owner Commercial Title Policies",
          phase,
          ownerName: providerName,
          dueDate: offset(7),
          notes: "All Schedule B exceptions reviewed and zoning/gap endorsements attached.",
        },
      ];
    case "SURVEYOR":
      return [
        {
          title: "Deliver Certified Legal Survey (R-Plan / RPR / BCLS)",
          phase,
          ownerName: providerName,
          dueDate: offset(16),
          notes: "Certified to sponsor, senior lender, and commercial title insurer.",
        },
      ];
    case "ARCHITECT":
      return [
        {
          title: "Schematic Massing & Permit Feasibility Package",
          phase,
          ownerName: providerName,
          dueDate: offset(25),
          notes: "GFA/NRA calculations, unit mix / floorplate layout, and provincial building code review.",
        },
      ];
    case "COST_CONSULTANT":
      return [
        {
          title: "Independent PQS Cost & Schedule Validation Report",
          phase,
          ownerName: providerName,
          dueDate: offset(18),
          notes: "Hard cost benchmark review, CCDC contract review, and lender project monitor sign-off.",
        },
      ];
    default:
      return [
        {
          title: `${SERVICE_CATEGORIES[category]?.shortLabel ?? category} Deliverable Sign-Off`,
          phase,
          ownerName: providerName,
          dueDate: offset(14),
          notes: "Final deliverable accepted into deal room for closing.",
        },
      ];
  }
}
