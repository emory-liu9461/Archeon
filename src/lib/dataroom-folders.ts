import { SERVICE_CATEGORIES, formatCurrency, type ServiceCategory } from "./constants";
import { DOCUMENT_TYPE_MAP, type DocumentType } from "./information-exchange";

export type DataRoomFolderId =
  | "01_Acquisition_APS_and_Legal"
  | "02_Financials_and_Rent_Roll"
  | "03_Leases_and_Estoppels"
  | "04_Utilities_Property_Tax_and_Bills"
  | "05_Financing_and_Guarantors"
  | "06_Planning_Survey_and_Construction"
  | "07_Due_Diligence_Reports";

export interface DataRoomFolderMeta {
  id: DataRoomFolderId;
  order: string;
  folderName: string;
  label: string;
  shortLabel: string;
  description: string;
}

export const DATAROOM_FOLDERS: DataRoomFolderMeta[] = [
  {
    id: "01_Acquisition_APS_and_Legal",
    order: "01",
    folderName: "01_Acquisition_APS_and_Legal",
    label: "01 · Acquisition, APS & Legal",
    shortLabel: "APS & Legal",
    description:
      "Purchase & Sale Agreements (APS), Corporate / LP / KYC entity documents, and Tax Structure.",
  },
  {
    id: "02_Financials_and_Rent_Roll",
    order: "02",
    folderName: "02_Financials_and_Rent_Roll",
    label: "02 · Financials & Rent Roll",
    shortLabel: "Financials & Rent Roll",
    description: "Current rent rolls, trailing 12-month (T12) operating statements, and NOI schedules.",
  },
  {
    id: "03_Leases_and_Estoppels",
    order: "03",
    folderName: "03_Leases_and_Estoppels",
    label: "03 · Leases & Estoppels",
    shortLabel: "Leases & Estoppels",
    description:
      "Executed commercial leases, tenant abstracts, renewal schedules, SNDAs, and estoppels.",
  },
  {
    id: "04_Utilities_Property_Tax_and_Bills",
    order: "04",
    folderName: "04_Utilities_Property_Tax_and_Bills",
    label: "04 · Utility Bills, Property Tax & Insurance",
    shortLabel: "Utilities, Tax & Bills",
    description:
      "Hydro/gas/water utility statements, municipal property tax bills, operating invoices, and insurance policies.",
  },
  {
    id: "05_Financing_and_Guarantors",
    order: "05",
    folderName: "05_Financing_and_Guarantors",
    label: "05 · Financing & Guarantors",
    shortLabel: "Financing & Guarantors",
    description:
      "Lender commitment letters, term sheets, sponsor track record, and guarantor PFS / CRA NOA / SREO files.",
  },
  {
    id: "06_Planning_Survey_and_Construction",
    order: "06",
    folderName: "06_Planning_Survey_and_Construction",
    label: "06 · Planning, Survey & Construction",
    shortLabel: "Planning & Construction",
    description:
      "Zoning approvals, municipal planning notes, surveys, site plans, construction budgets, and QS costing reports.",
  },
  {
    id: "07_Due_Diligence_Reports",
    order: "07",
    folderName: "07_Due_Diligence_Reports",
    label: "07 · Due Diligence Reports",
    shortLabel: "Diligence Reports",
    description:
      "AACI appraisals, CSA Phase I/II environmental reports, building condition (PCA), and engineering studies.",
  },
];

export const DATAROOM_FOLDER_MAP: Record<DataRoomFolderId, DataRoomFolderMeta> = Object.fromEntries(
  DATAROOM_FOLDERS.map((f) => [f.id, f])
) as Record<DataRoomFolderId, DataRoomFolderMeta>;

export function getFolderForDocType(docType: string): DataRoomFolderId {
  switch (docType as DocumentType) {
    case "APS_CONTRACT":
    case "CORPORATE_ENTITY":
    case "TAX_STRUCTURE":
      return "01_Acquisition_APS_and_Legal";
    case "RENT_ROLL_T12":
      return "02_Financials_and_Rent_Roll";
    case "LEASES_ESTOPPELS":
      return "03_Leases_and_Estoppels";
    case "OPERATING_BILLS":
    case "INSURANCE_LOSS_RUNS":
      return "04_Utilities_Property_Tax_and_Bills";
    case "COMMITMENT_LETTER":
    case "OWNER_SPONSOR_INFO":
      return "05_Financing_and_Guarantors";
    case "ZONING_ENTITLEMENTS":
    case "ZONING_APPROVAL_NOTES":
    case "SITE_PLANS_SURVEY":
    case "CONSTRUCTION_BUDGET":
    case "QS_COSTING_REPORT":
      return "06_Planning_Survey_and_Construction";
    case "APPRAISAL_REPORT":
    case "ENVIRONMENTAL_REPORT":
    case "PRIOR_ENVIRONMENTAL":
    case "CAPEX_ENGINEERING":
    default:
      return "07_Due_Diligence_Reports";
  }
}

export function sanitizeFileName(input: string, fallback = "document"): string {
  const cleaned = input
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned.slice(0, 120) || fallback;
}

export type DataRoomItemKind = "DOCUMENT" | "PORTFOLIO_RECORD" | "GUARANTOR_FILE";

export interface DataRoomFileItem {
  /** Unique selection key: doc ID for DOCUMENT, "pr:<id>" for PORTFOLIO_RECORD, "guar:<id>:<slot>" for GUARANTOR_FILE */
  selectionKey: string;
  kind: DataRoomItemKind;
  rawId: string;
  folderId: DataRoomFolderId;
  categoryLabel: string;
  docType: string;
  title: string;
  /** Display filename as it will appear in the exported folder */
  exportFileName: string;
  fileName: string | null;
  fileUrl: string | null;
  summary: string;
  status: string;
  versionNumber: number;
  versionCount: number;
  latestChangeNote: string | null;
  sourceLabel: string;
  uploadedBy: string;
  updatedAt: string;
  allowDownload: boolean;
  storageProvider?: string;
  externalWebUrl?: string | null;
  externalFolderPath?: string | null;
  /** Prior versions for DOCUMENT items */
  versions: {
    id: string;
    versionNumber: number;
    fileName: string | null;
    fileUrl: string | null;
    summaryData: string;
    changeNote: string | null;
    uploadedBy: string | null;
    createdAt: string;
  }[];
}

export interface DataRoomInputDoc {
  id: string;
  docType: string;
  title: string;
  status: string;
  summaryData: string;
  fileName: string | null;
  fileUrl: string | null;
  uploadedBy: string | null;
  uploadedByRole: string;
  sourceCategory: string | null;
  allowDownload: boolean;
  versionNumber?: number;
  latestChangeNote?: string | null;
  storageProvider?: string;
  externalWebUrl?: string | null;
  externalFolderPath?: string | null;
  updatedAt: string | Date;
  versions?: {
    id: string;
    versionNumber: number;
    fileName: string | null;
    fileUrl: string | null;
    summaryData: string;
    changeNote: string | null;
    uploadedBy: string | null;
    createdAt: string | Date;
  }[];
}

export interface DataRoomInputPortfolioRecord {
  id: string;
  recordType: string; // LEASE | OPERATING_BILL
  title: string;
  counterparty: string;
  amountMonthly: number | null;
  amountAnnual: number | null;
  areaSqFt?: number | null;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  status: string;
  fileName: string | null;
  fileUrl: string | null;
  notes: string | null;
  uploadedBy: string;
  uploadedByRole: string;
  updatedAt: string | Date;
}

export interface DataRoomInputProjectGuarantor {
  id: string;
  guaranteeType: string;
  guaranteePct: number | null;
  guarantor: {
    id: string;
    fullName: string;
    organizationName: string;
    netWorth: number;
    liquidAssets: number;
    creditScoreBand: string;
    pfsFileName: string | null;
    pfsFileUrl: string | null;
    noaFileName: string | null;
    noaFileUrl: string | null;
    sreoFileName: string | null;
    sreoFileUrl: string | null;
    updatedAt: string | Date;
  };
}

function toIso(d: string | Date): string {
  return d instanceof Date ? d.toISOString() : String(d);
}

/**
 * Unifies all uploaded ProjectDocuments (excluding unfulfilled REQUESTED placeholders),
 * PortfolioRecords (Leases, Utility Bills, Property Tax, Operating Bills), and attached
 * Guarantor documents into a single computer-style numbered folder structure.
 */
export function buildDataRoomItems(input: {
  documents?: DataRoomInputDoc[];
  portfolioRecords?: DataRoomInputPortfolioRecord[];
  projectGuarantors?: DataRoomInputProjectGuarantor[];
  includeRequested?: boolean;
}): DataRoomFileItem[] {
  const items: DataRoomFileItem[] = [];

  for (const doc of input.documents ?? []) {
    if (!input.includeRequested && doc.status === "REQUESTED") continue;

    const folderId = getFolderForDocType(doc.docType);
    const meta = DOCUMENT_TYPE_MAP[doc.docType as DocumentType];
    const currentVersion = doc.versionNumber ?? 1;
    const versions = (doc.versions ?? []).map((v) => ({
      id: v.id,
      versionNumber: v.versionNumber,
      fileName: v.fileName,
      fileUrl: v.fileUrl,
      summaryData: v.summaryData,
      changeNote: v.changeNote,
      uploadedBy: v.uploadedBy,
      createdAt: toIso(v.createdAt),
    }));

    const sourceLabel = doc.sourceCategory
      ? SERVICE_CATEGORIES[doc.sourceCategory as ServiceCategory]?.shortLabel ?? doc.sourceCategory
      : doc.uploadedByRole === "PROPERTY_MANAGER"
        ? "Property Manager"
        : doc.uploadedByRole === "SERVICE_PROVIDER"
          ? "Service Provider"
          : "Project Owner";

    const exportFileName = doc.fileName
      ? sanitizeFileName(doc.fileName)
      : `${sanitizeFileName(doc.title)}_v${currentVersion}.txt`;

    items.push({
      selectionKey: doc.id,
      kind: "DOCUMENT",
      rawId: doc.id,
      folderId,
      categoryLabel: meta?.shortLabel ?? doc.docType,
      docType: doc.docType,
      title: doc.title,
      exportFileName,
      fileName: doc.fileName,
      fileUrl: doc.fileUrl,
      summary: doc.summaryData,
      status: doc.status,
      versionNumber: currentVersion,
      versionCount: Math.max(1, versions.length),
      latestChangeNote: doc.latestChangeNote ?? null,
      sourceLabel,
      uploadedBy: doc.uploadedBy || sourceLabel,
      updatedAt: toIso(doc.updatedAt),
      allowDownload: doc.allowDownload !== false,
      storageProvider: doc.storageProvider ?? "ARCHEON_VAULT",
      externalWebUrl: doc.externalWebUrl ?? null,
      externalFolderPath: doc.externalFolderPath ?? null,
      versions,
    });
  }

  for (const rec of input.portfolioRecords ?? []) {
    const isLease = rec.recordType === "LEASE";
    const folderId: DataRoomFolderId = isLease
      ? "03_Leases_and_Estoppels"
      : "04_Utilities_Property_Tax_and_Bills";

    const lowerMeta = `${rec.title} ${rec.counterparty}`.toLowerCase();
    const inferredBillLabel = /tax|municip|assessment/.test(lowerMeta)
      ? "Property Tax"
      : /hydro|gas|water|enbridge|electric|utilit|fortis|bc hydro/.test(lowerMeta)
        ? "Utility Bill"
        : /insur/.test(lowerMeta)
          ? "Insurance"
          : "Operating Bill";

    const parts: string[] = [rec.counterparty];
    if (rec.areaSqFt) parts.push(`${rec.areaSqFt.toLocaleString("en-CA")} SF`);
    if (rec.amountAnnual) parts.push(`${formatCurrency(rec.amountAnnual, "CAD", false)}/yr`);
    else if (rec.amountMonthly) parts.push(`${formatCurrency(rec.amountMonthly, "CAD", false)}/mo`);
    if (rec.notes) parts.push(rec.notes);

    const exportFileName = rec.fileName
      ? sanitizeFileName(rec.fileName)
      : `${sanitizeFileName(rec.title)}.txt`;

    items.push({
      selectionKey: `pr:${rec.id}`,
      kind: "PORTFOLIO_RECORD",
      rawId: rec.id,
      folderId,
      categoryLabel: isLease ? "Lease" : inferredBillLabel,
      docType: isLease ? "LEASES_ESTOPPELS" : "OPERATING_BILLS",
      title: rec.title,
      exportFileName,
      fileName: rec.fileName,
      fileUrl: rec.fileUrl,
      summary: parts.join(" · "),
      status: rec.status,
      versionNumber: 1,
      versionCount: 1,
      latestChangeNote: null,
      sourceLabel: rec.uploadedByRole === "PROPERTY_MANAGER" ? "Property Manager" : "Project Owner",
      uploadedBy: rec.uploadedBy,
      updatedAt: toIso(rec.updatedAt),
      allowDownload: true,
      versions: [],
    });
  }

  for (const link of input.projectGuarantors ?? []) {
    const g = link.guarantor;
    const slots: {
      slot: "pfs" | "noa" | "sreo";
      label: string;
      fileName: string | null;
      fileUrl: string | null;
    }[] = [
      { slot: "pfs", label: "Personal Financial Statement (PFS)", fileName: g.pfsFileName, fileUrl: g.pfsFileUrl },
      { slot: "noa", label: "CRA Notice of Assessment (NOA)", fileName: g.noaFileName, fileUrl: g.noaFileUrl },
      { slot: "sreo", label: "Schedule of Real Estate Owned (SREO)", fileName: g.sreoFileName, fileUrl: g.sreoFileUrl },
    ];

    for (const s of slots) {
      if (!s.fileName && !s.fileUrl) continue;
      items.push({
        selectionKey: `guar:${g.id}:${s.slot}`,
        kind: "GUARANTOR_FILE",
        rawId: g.id,
        folderId: "05_Financing_and_Guarantors",
        categoryLabel: "Guarantor File",
        docType: "OWNER_SPONSOR_INFO",
        title: `${g.fullName} — ${s.label}`,
        exportFileName: sanitizeFileName(
          s.fileName || `${g.fullName}_${s.slot.toUpperCase()}.pdf`
        ),
        fileName: s.fileName,
        fileUrl: s.fileUrl,
        summary: `${g.fullName} (${g.organizationName}) · ${link.guaranteeType.replace(/_/g, " ")}${
          link.guaranteePct ? ` (${link.guaranteePct}%)` : ""
        } · PNW ${formatCurrency(g.netWorth, "CAD", true)} · Liquid ${formatCurrency(
          g.liquidAssets,
          "CAD",
          true
        )} · Credit ${g.creditScoreBand}`,
        status: "VERIFIED",
        versionNumber: 1,
        versionCount: 1,
        latestChangeNote: null,
        sourceLabel: "Guarantor Profile",
        uploadedBy: g.fullName,
        updatedAt: toIso(g.updatedAt),
        allowDownload: true,
        versions: [],
      });
    }
  }

  return items;
}
