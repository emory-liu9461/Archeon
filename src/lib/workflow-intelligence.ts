import type {
  SerializedProject,
  SerializedPortfolioRecord,
  SerializedProjectDocument,
} from "@/components/project/types";

export interface DocumentExpiryInfo {
  status: "EXPIRED" | "EXPIRING_SOON" | "CURRENT" | "NONE";
  daysRemaining: number | null;
  expiryDate: Date | null;
  label: string | null;
}

const DEFAULT_SHELF_LIFE_DAYS: Record<string, { days: number; label: string }> = {
  ENVIRONMENTAL_REPORT: { days: 180, label: "ESA 6-mo shelf life" },
  PRIOR_ENVIRONMENTAL: { days: 180, label: "ESA 6-mo shelf life" },
  APPRAISAL_REPORT: { days: 90, label: "AACI 90-day shelf life" },
  INSURANCE_LOSS_RUNS: { days: 365, label: "Annual COI renewal" },
  CAPEX_ENGINEERING: { days: 365, label: "PCA 12-mo shelf life" },
};

export function getDocumentExpiryInfo(
  doc: Pick<SerializedProjectDocument, "docType" | "status" | "expiresAt" | "updatedAt" | "createdAt">
): DocumentExpiryInfo {
  if (doc.status === "REQUESTED") {
    return { status: "NONE", daysRemaining: null, expiryDate: null, label: null };
  }

  let expiryDate: Date | null = null;
  let shelfLabel: string | null = null;

  if (doc.expiresAt) {
    const parsed = new Date(doc.expiresAt);
    if (!Number.isNaN(parsed.getTime())) {
      expiryDate = parsed;
      shelfLabel = "Document expiry";
    }
  } else {
    const rule = DEFAULT_SHELF_LIFE_DAYS[doc.docType];
    if (rule) {
      const base = new Date(doc.updatedAt || doc.createdAt);
      if (!Number.isNaN(base.getTime())) {
        expiryDate = new Date(base.getTime() + rule.days * 24 * 60 * 60 * 1000);
        shelfLabel = rule.label;
      }
    }
  }

  if (!expiryDate) {
    return { status: "NONE", daysRemaining: null, expiryDate: null, label: null };
  }

  const daysRemaining = Math.ceil((expiryDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  if (daysRemaining < 0) {
    return {
      status: "EXPIRED",
      daysRemaining,
      expiryDate,
      label: `Expired ${Math.abs(daysRemaining)}d ago (${shelfLabel})`,
    };
  }
  if (daysRemaining <= 30) {
    return {
      status: "EXPIRING_SOON",
      daysRemaining,
      expiryDate,
      label: `Expires in ${daysRemaining}d (${shelfLabel})`,
    };
  }
  return {
    status: "CURRENT",
    daysRemaining,
    expiryDate,
    label: `Valid ${daysRemaining}d`,
  };
}

export interface LeaseAlert {
  recordId: string;
  title: string;
  tenant: string;
  endDate: string;
  daysToExpiry: number;
  optionNoticeDays: number;
  daysToOptionDeadline: number;
  urgency: "CRITICAL_60D" | "UPCOMING_90D" | "WATCH_180D" | "STABLE";
  annualRent: number;
  escalationPct: number | null;
}

export function computeLeaseAlerts(records: SerializedPortfolioRecord[]): LeaseAlert[] {
  const now = Date.now();
  return records
    .filter((r) => r.recordType === "LEASE" && r.endDate)
    .map((r) => {
      const endMs = new Date(r.endDate!).getTime();
      const daysToExpiry = Math.ceil((endMs - now) / (24 * 60 * 60 * 1000));
      const optionNoticeDays = r.optionNoticeDays ?? 180;
      const daysToOptionDeadline = daysToExpiry - optionNoticeDays;
      const urgency: LeaseAlert["urgency"] =
        daysToExpiry <= 60
          ? "CRITICAL_60D"
          : daysToExpiry <= 90
            ? "UPCOMING_90D"
            : daysToExpiry <= 180
              ? "WATCH_180D"
              : "STABLE";
      return {
        recordId: r.id,
        title: r.title,
        tenant: r.counterparty,
        endDate: r.endDate!,
        daysToExpiry,
        optionNoticeDays,
        daysToOptionDeadline,
        urgency,
        annualRent: r.amountAnnual ?? (r.amountMonthly ? r.amountMonthly * 12 : 0),
        escalationPct: r.escalationPct ?? null,
      };
    })
    .sort((a, b) => a.daysToExpiry - b.daysToExpiry);
}

export interface CamReconciliationSummary {
  totalAnnualBills: number;
  recoverableAnnual: number;
  nonRecoverableAnnual: number;
  recoveryPct: number;
  dueBillsCount: number;
}

export function computeCamReconciliation(
  records: SerializedPortfolioRecord[]
): CamReconciliationSummary {
  const bills = records.filter((r) => r.recordType === "OPERATING_BILL");
  let recoverableAnnual = 0;
  let nonRecoverableAnnual = 0;
  let dueBillsCount = 0;

  for (const b of bills) {
    const annual = b.amountAnnual ?? (b.amountMonthly ? b.amountMonthly * 12 : 0);
    if (b.status === "DUE") dueBillsCount += 1;
    // Default Canadian commercial assumption: property tax, utility, insurance are recoverable unless marked NON_RECOVERABLE
    if (b.recoveryType === "NON_RECOVERABLE") {
      nonRecoverableAnnual += annual;
    } else {
      recoverableAnnual += annual;
    }
  }

  const totalAnnualBills = recoverableAnnual + nonRecoverableAnnual;
  const recoveryPct = totalAnnualBills > 0 ? (recoverableAnnual / totalAnnualBills) * 100 : 0;

  return {
    totalAnnualBills,
    recoverableAnnual,
    nonRecoverableAnnual,
    recoveryPct,
    dueBillsCount,
  };
}

export interface StandardClosingConditionTemplate {
  code: string;
  title: string;
  category: string;
  responsibleRole: string;
  blocking: boolean;
  notes: string;
}

export const STANDARD_CANADIAN_CLOSING_CONDITIONS: StandardClosingConditionTemplate[] = [
  {
    code: "CP-01",
    title: "Executed Lender Commitment Letter & Loan Security Package",
    category: "LENDER",
    responsibleRole: "Lender / Real Estate Lawyer",
    blocking: true,
    notes: "Mortgage charge, GSA, assignment of rents, and guarantor covenants.",
  },
  {
    code: "CP-02",
    title: "AACI / CUSPAP Appraisal with Reliance Letter Addressed to Lender",
    category: "APPRAISER",
    responsibleRole: "Commercial Appraiser (AACI)",
    blocking: true,
    notes: "Must be dated within 90 days of funding and addressed to Lender.",
  },
  {
    code: "CP-03",
    title: "CSA Z768 Phase I ESA Report + Lender Reliance Letter",
    category: "ENVIRONMENTAL",
    responsibleRole: "Environmental Consultant",
    blocking: true,
    notes: "Valid within 6 months of closing; reliance letter issued to Lender.",
  },
  {
    code: "CP-04",
    title: "Commercial Title Insurance Policy & Off-Title Zoning Compliance",
    category: "TITLE_ESCROW",
    responsibleRole: "Title Insurance / Legal Counsel",
    blocking: true,
    notes: "Owner + Lender commercial policies with gap coverage & survey endorsement.",
  },
  {
    code: "CP-05",
    title: "Property / Builder's Risk Certificate of Insurance (Lender as Loss Payee)",
    category: "INSURANCE",
    responsibleRole: "Insurance Broker",
    blocking: true,
    notes: "All-risk replacement cost, CGL, and 12-month rental income coverage.",
  },
  {
    code: "CP-06",
    title: "Guarantor Net Worth Statements, NOAs & Corporate Articles",
    category: "OWNER",
    responsibleRole: "Project Owner / Sponsor",
    blocking: true,
    notes: "Verified personal net worth statements and corporate borrowing resolution.",
  },
  {
    code: "CP-07",
    title: "PQS Class A Cost Report / ASTM E2018 PCA Engineering Sign-Off",
    category: "COST_CONSULTANT",
    responsibleRole: "Quantity Surveyor / Building Engineer",
    blocking: false,
    notes: "Confirms construction budget or 10-year CapEx reserve adequacy.",
  },
];

export type ActivityRoleFilter = "ALL" | "OWNER" | "DM" | "PM" | "PROVIDER" | "EXTERNAL";

export interface ActivityFeedEntry {
  id: string;
  timestamp: string;
  roleBucket: Exclude<ActivityRoleFilter, "ALL">;
  actor: string;
  badge: string;
  title: string;
  detail?: string;
}

export function buildProjectActivityFeed(project: SerializedProject): ActivityFeedEntry[] {
  const entries: ActivityFeedEntry[] = [];

  for (const n of project.notes ?? []) {
    const roleBucket: ActivityFeedEntry["roleBucket"] =
      n.authorRole === "DEVELOPMENT_MANAGER"
        ? "DM"
        : n.authorRole === "PROPERTY_MANAGER"
          ? "PM"
          : n.authorRole === "PROVIDER"
            ? "PROVIDER"
            : "OWNER";
    entries.push({
      id: `note-${n.id}`,
      timestamp: n.createdAt,
      roleBucket,
      actor: n.authorName,
      badge: "Deal Note",
      title: n.content,
    });
  }

  for (const g of project.phaseGateSignOffs ?? []) {
    entries.push({
      id: `gate-${g.id}`,
      timestamp: g.signedAt,
      roleBucket: g.signedByRole === "DEVELOPMENT_MANAGER" ? "DM" : "OWNER",
      actor: g.signedByName,
      badge: "Phase Gate Sign-Off",
      title: `Advanced phase ${g.fromPhase.replace(/_/g, " ")} → ${g.toPhase.replace(/_/g, " ")}`,
      detail: `${g.approvedItemCnt} approved items · ${g.snapshotDocCount} vault docs locked${g.lenderCoSign ? ` · Lender co-sign: ${g.lenderCoSign}` : ""}`,
    });
  }

  for (const a of project.documentApprovals ?? []) {
    const docTitle =
      project.documents?.find((d) => d.id === a.documentId)?.title ?? "Vault Document";
    entries.push({
      id: `appr-${a.id}`,
      timestamp: a.signedAt,
      roleBucket:
        a.approverRole === "DEVELOPMENT_MANAGER"
          ? "DM"
          : a.approverRole === "PROPERTY_MANAGER"
            ? "PM"
            : a.approverRole === "SERVICE_PROVIDER"
              ? "PROVIDER"
              : "OWNER",
      actor: a.approverName,
      badge: a.decision === "APPROVED" ? "Doc Approved" : "Changes Requested",
      title: `${docTitle} (v${a.versionNumber})`,
      detail: a.notes || undefined,
    });
  }

  for (const d of project.constructionDraws ?? []) {
    entries.push({
      id: `draw-${d.id}`,
      timestamp: d.updatedAt,
      roleBucket: "DM",
      actor: d.pqsCertifier || project.developmentManagerContact || project.sponsorContact,
      badge: `Draw #${d.drawNumber} · ${d.status.replace(/_/g, " ")}`,
      title: `${d.title} (${d.periodLabel})`,
      detail: `Net advance CA$${Math.round(d.netAdvanceAmount).toLocaleString("en-CA")} after ${d.holdbackPct}% statutory holdback`,
    });
  }

  for (const co of project.changeOrders ?? []) {
    entries.push({
      id: `co-${co.id}`,
      timestamp: co.updatedAt,
      roleBucket: co.approvedByRole === "PROJECT_OWNER" ? "OWNER" : "DM",
      actor: co.approvedBy || co.contractorName,
      badge: `${co.coNumber} · ${co.status.replace(/_/g, " ")}`,
      title: `${co.title} (CA$${Math.round(co.amount).toLocaleString("en-CA")})`,
      detail: co.appliedToBudget ? "Applied to project Hard Costs / Contingency" : undefined,
    });
  }

  for (const req of project.interPartyRequests ?? []) {
    entries.push({
      id: `ipr-${req.id}`,
      timestamp: req.createdAt,
      roleBucket:
        req.fromRole === "DEVELOPMENT_MANAGER"
          ? "DM"
          : req.fromRole === "PROPERTY_MANAGER"
            ? "PM"
            : req.fromRole === "SERVICE_PROVIDER"
              ? "PROVIDER"
              : "OWNER",
      actor: req.fromName,
      badge: req.requestType.replace(/_/g, " "),
      title: `${req.subject} → ${req.toName}`,
      detail: `Status: ${req.status}`,
    });
  }

  for (const pkg of project.externalSharePackages ?? []) {
    entries.push({
      id: `ext-${pkg.id}`,
      timestamp: pkg.sentAt,
      roleBucket: "EXTERNAL",
      actor: pkg.recipientFirm,
      badge: `External Package · ${pkg.status}`,
      title: pkg.packageTitle,
      detail: `Recipient: ${pkg.recipientEmail}`,
    });
  }

  return entries.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

export interface ActionQueueItem {
  id: string;
  queue: "WAITING_ON_ME" | "WAITING_ON_OTHERS";
  category: string;
  title: string;
  projectName: string;
  projectId: string;
  href: string;
  party?: string;
  urgency: "HIGH" | "MEDIUM";
  meta: string;
}

export function buildPortfolioActionQueues(
  projects: {
    id: string;
    name: string;
    documents?: Pick<
      SerializedProjectDocument,
      "id" | "title" | "docType" | "status" | "expiresAt" | "updatedAt" | "createdAt"
    >[];
    interPartyRequests?: {
      id: string;
      subject: string;
      status: string;
      fromName: string;
      toName: string;
      toRole: string;
    }[];
    externalSharePackages?: {
      id: string;
      packageTitle: string;
      recipientFirm: string;
      status: string;
    }[];
    closingConditions?: {
      id: string;
      code: string;
      title: string;
      status: string;
      blocking: boolean;
      responsibleRole: string;
    }[];
    changeOrders?: {
      id: string;
      coNumber: string;
      title: string;
      amount: number;
      status: string;
      requiresOwnerSignOff: boolean;
    }[];
    rfiSubmittals?: {
      id: string;
      rfiNumber: string;
      title: string;
      assignedPartyName: string | null;
      dueDate: string | Date;
      status: string;
    }[];
    portfolioRecords?: {
      id: string;
      recordType: string;
      title: string;
      counterparty: string;
      endDate: string | Date | null;
      status: string;
    }[];
  }[]
): { waitingOnMe: ActionQueueItem[]; waitingOnOthers: ActionQueueItem[] } {
  const waitingOnMe: ActionQueueItem[] = [];
  const waitingOnOthers: ActionQueueItem[] = [];
  const now = Date.now();

  for (const p of projects) {
    const shortName = p.name.split("—")[0].trim();

    for (const co of p.changeOrders ?? []) {
      if (co.status === "PENDING") {
        waitingOnMe.push({
          id: `co-${co.id}`,
          queue: "WAITING_ON_ME",
          category: "Change Order",
          title: `${co.coNumber}: ${co.title}`,
          projectName: shortName,
          projectId: p.id,
          href: `/projects/${p.id}?tab=development`,
          urgency: co.requiresOwnerSignOff ? "HIGH" : "MEDIUM",
          meta: `CA$${Math.round(co.amount).toLocaleString("en-CA")}${co.requiresOwnerSignOff ? " · Owner sign-off required" : ""}`,
        });
      }
    }

    for (const cp of p.closingConditions ?? []) {
      if (cp.status !== "SATISFIED" && cp.status !== "WAIVED") {
        const isOwner = cp.responsibleRole.toLowerCase().includes("owner");
        const item: ActionQueueItem = {
          id: `cp-${cp.id}`,
          queue: isOwner ? "WAITING_ON_ME" : "WAITING_ON_OTHERS",
          category: "Closing CP",
          title: `${cp.code}: ${cp.title}`,
          projectName: shortName,
          projectId: p.id,
          href: `/projects/${p.id}?tab=closing`,
          party: cp.responsibleRole,
          urgency: cp.blocking ? "HIGH" : "MEDIUM",
          meta: `${cp.blocking ? "Blocking funding" : "Non-blocking"} · ${cp.responsibleRole}`,
        };
        if (isOwner) waitingOnMe.push(item);
        else waitingOnOthers.push(item);
      }
    }

    for (const rfi of p.rfiSubmittals ?? []) {
      if (rfi.status === "OPEN") {
        const dueMs = new Date(rfi.dueDate).getTime();
        const daysLeft = Math.ceil((dueMs - now) / (24 * 60 * 60 * 1000));
        waitingOnOthers.push({
          id: `rfi-${rfi.id}`,
          queue: "WAITING_ON_OTHERS",
          category: "RFI / Submittal",
          title: `${rfi.rfiNumber}: ${rfi.title}`,
          projectName: shortName,
          projectId: p.id,
          href: `/projects/${p.id}?tab=development`,
          party: rfi.assignedPartyName || "Consultant",
          urgency: daysLeft < 0 ? "HIGH" : "MEDIUM",
          meta: daysLeft < 0 ? `Overdue by ${Math.abs(daysLeft)}d` : `Due in ${daysLeft}d`,
        });
      }
    }

    for (const req of p.interPartyRequests ?? []) {
      if (req.status !== "FULFILLED") {
        const isToOwner = req.toRole === "PROJECT_OWNER";
        const item: ActionQueueItem = {
          id: `ipr-${req.id}`,
          queue: isToOwner ? "WAITING_ON_ME" : "WAITING_ON_OTHERS",
          category: "Inter-Party",
          title: req.subject.replace(/^Request:\s*/i, ""),
          projectName: shortName,
          projectId: p.id,
          href: `/projects/${p.id}?tab=interparty`,
          party: isToOwner ? req.fromName : req.toName,
          urgency: "MEDIUM",
          meta: isToOwner ? `From ${req.fromName}` : `Waiting on ${req.toName}`,
        };
        if (isToOwner) waitingOnMe.push(item);
        else waitingOnOthers.push(item);
      }
    }

    for (const pkg of p.externalSharePackages ?? []) {
      if (pkg.status === "SENT" || pkg.status === "VIEWED" || pkg.status === "PARTIAL") {
        waitingOnOthers.push({
          id: `pkg-${pkg.id}`,
          queue: "WAITING_ON_OTHERS",
          category: "External Package",
          title: pkg.packageTitle,
          projectName: shortName,
          projectId: p.id,
          href: `/projects/${p.id}?tab=dataroom`,
          party: pkg.recipientFirm,
          urgency: "MEDIUM",
          meta: `${pkg.recipientFirm} · ${pkg.status}`,
        });
      }
    }

    for (const doc of p.documents ?? []) {
      const exp = getDocumentExpiryInfo(doc);
      if (exp.status === "EXPIRED" || exp.status === "EXPIRING_SOON") {
        waitingOnMe.push({
          id: `exp-${doc.id}`,
          queue: "WAITING_ON_ME",
          category: "Doc Expiry",
          title: doc.title,
          projectName: shortName,
          projectId: p.id,
          href: `/projects/${p.id}?tab=dataroom`,
          urgency: exp.status === "EXPIRED" ? "HIGH" : "MEDIUM",
          meta: exp.label || "Renewal needed",
        });
      }
    }

    for (const rec of p.portfolioRecords ?? []) {
      if (rec.recordType === "LEASE" && rec.endDate) {
        const days = Math.ceil((new Date(rec.endDate).getTime() - now) / (24 * 60 * 60 * 1000));
        if (days <= 180) {
          waitingOnMe.push({
            id: `lease-${rec.id}`,
            queue: "WAITING_ON_ME",
            category: "Lease Expiry",
            title: `${rec.counterparty} — ${rec.title}`,
            projectName: shortName,
            projectId: p.id,
            href: `/projects/${p.id}?tab=dataroom`,
            urgency: days <= 60 ? "HIGH" : "MEDIUM",
            meta: days < 0 ? `Expired ${Math.abs(days)}d ago` : `Expires in ${days}d`,
          });
        }
      }
    }
  }

  return { waitingOnMe, waitingOnOthers };
}
