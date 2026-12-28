"use client";

import { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  FolderTree,
  HardDriveDownload,
  Mail,
  Package,
  Plus,
  Search,
  Send,
  X,
} from "lucide-react";
import {
  SERVICE_CATEGORY_LIST,
  formatDate,
  parseJsonArray,
} from "@/lib/constants";
import {
  DATAROOM_FOLDER_MAP,
  DATAROOM_FOLDERS,
  buildDataRoomItems,
  type DataRoomFileItem,
  type DataRoomFolderId,
} from "@/lib/dataroom-folders";
import { CloudDriveConnectorBar } from "./CloudDriveConnectorBar";
import type { SerializedProject } from "./types";

interface DataRoomExplorerTabProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
  onOpenVaultUpload?: () => void;
}

const EXTRA_EXTERNAL_ROLES = [
  { value: "EXTERNAL_BUYER", label: "Prospective Buyer / Purchaser" },
  { value: "EXTERNAL_INVESTOR", label: "LP / Co-Investor / Family Office" },
  { value: "MUNICIPALITY", label: "Municipality / Planning Office" },
  { value: "EXTERNAL_CONSULTANT", label: "Other External Party / Consultant" },
];

function getFileIcon(fileName: string | null) {
  if (fileName && /\.(csv|xlsx|xls|tsv)$/i.test(fileName)) {
    return <FileSpreadsheet className="w-4 h-4 text-pine shrink-0" />;
  }
  if (fileName && /\.(zip|rar|7z)$/i.test(fileName)) {
    return <FileArchive className="w-4 h-4 text-brass shrink-0" />;
  }
  return <FileText className="w-4 h-4 text-pine shrink-0" />;
}

export function DataRoomExplorerTab({
  project,
  onRefresh,
  onOpenVaultUpload,
}: DataRoomExplorerTabProps) {
  const [activeFolder, setActiveFolder] = useState<DataRoomFolderId | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [expandedItemKey, setExpandedItemKey] = useState<string | null>(null);
  const [includePriorVersions, setIncludePriorVersions] = useState(true);
  const [exportingZip, setExportingZip] = useState<"FULL" | "SELECTED" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Non-connected party package composer state
  const [showExternalComposer, setShowExternalComposer] = useState(false);
  const [recipientRole, setRecipientRole] = useState("LENDER");
  const [recipientFirm, setRecipientFirm] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [packageTitle, setPackageTitle] = useState("");
  const [packageMessage, setPackageMessage] = useState("");
  const [expiresInDays, setExpiresInDays] = useState(30);
  const [allowExternalUploads, setAllowExternalUploads] = useState(true);
  const [includeGuarantors, setIncludeGuarantors] = useState(false);
  const [requestedBackInput, setRequestedBackInput] = useState("");
  const [sendingPackage, setSendingPackage] = useState(false);
  const [packageError, setPackageError] = useState<string | null>(null);
  const [createdPackage, setCreatedPackage] = useState<{
    id: string;
    token: string;
    packageTitle: string;
    recipientFirm: string;
    recipientEmail: string;
    fileCount: number;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const allItems = useMemo(
    () =>
      buildDataRoomItems({
        documents: project.documents ?? [],
        portfolioRecords: project.portfolioRecords ?? [],
        projectGuarantors: project.projectGuarantors ?? [],
      }),
    [project.documents, project.portfolioRecords, project.projectGuarantors]
  );

  const itemsByFolder = useMemo(() => {
    const map = new Map<DataRoomFolderId, DataRoomFileItem[]>();
    for (const f of DATAROOM_FOLDERS) {
      map.set(f.id, []);
    }
    for (const item of allItems) {
      map.get(item.folderId)?.push(item);
    }
    return map;
  }, [allItems]);

  const visibleItems = useMemo(() => {
    const base =
      activeFolder === "ALL" ? allItems : itemsByFolder.get(activeFolder) ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.exportFileName.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.sourceLabel.toLowerCase().includes(q) ||
        item.folderId.toLowerCase().includes(q)
    );
  }, [allItems, activeFolder, itemsByFolder, searchQuery]);

  const selectedItems = useMemo(
    () => allItems.filter((item) => selectedKeys.has(item.selectionKey)),
    [allItems, selectedKeys]
  );

  const selectedFolderCount = useMemo(() => {
    const folders = new Set(selectedItems.map((i) => i.folderId));
    return folders.size;
  }, [selectedItems]);

  function toggleItem(key: string) {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleFolderSelection(folderId: DataRoomFolderId) {
    const folderItems = itemsByFolder.get(folderId) ?? [];
    if (folderItems.length === 0) return;
    const allChecked = folderItems.every((i) => selectedKeys.has(i.selectionKey));
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const item of folderItems) {
        if (allChecked) next.delete(item.selectionKey);
        else next.add(item.selectionKey);
      }
      return next;
    });
  }

  function selectAllVisible() {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const item of visibleItems) {
        next.add(item.selectionKey);
      }
      return next;
    });
  }

  function applyQuickPack(mode: "ALL" | "CLEAR" | "OPS_APS" | "LENDER" | "OPS") {
    if (mode === "CLEAR") {
      setSelectedKeys(new Set());
      return;
    }
    if (mode === "ALL") {
      setSelectedKeys(new Set(allItems.map((i) => i.selectionKey)));
      return;
    }
    if (mode === "OPS_APS") {
      const matched = allItems.filter(
        (i) =>
          i.folderId === "04_Utilities_Property_Tax_and_Bills" ||
          i.docType === "APS_CONTRACT" ||
          i.folderId === "03_Leases_and_Estoppels"
      );
      setSelectedKeys(new Set(matched.map((i) => i.selectionKey)));
      return;
    }
    if (mode === "LENDER") {
      const lenderFolders = new Set<DataRoomFolderId>([
        "01_Acquisition_APS_and_Legal",
        "02_Financials_and_Rent_Roll",
        "05_Financing_and_Guarantors",
        "07_Due_Diligence_Reports",
      ]);
      const matched = allItems.filter((i) => lenderFolders.has(i.folderId));
      setSelectedKeys(new Set(matched.map((i) => i.selectionKey)));
      return;
    }
    if (mode === "OPS") {
      const matched = allItems.filter(
        (i) =>
          i.folderId === "03_Leases_and_Estoppels" ||
          i.folderId === "04_Utilities_Property_Tax_and_Bills"
      );
      setSelectedKeys(new Set(matched.map((i) => i.selectionKey)));
    }
  }

  async function handleDownloadZip(mode: "FULL" | "SELECTED") {
    setExportError(null);
    setExportingZip(mode);
    try {
      const res =
        mode === "FULL"
          ? await fetch(
              `/api/projects/${project.id}/dataroom-export?includePriorVersions=${String(
                includePriorVersions
              )}`,
              { method: "GET" }
            )
          : await fetch(`/api/projects/${project.id}/dataroom-export`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                selectionKeys: Array.from(selectedKeys),
                includePriorVersions,
                packageLabel:
                  selectedFolderCount === 1 && selectedItems[0]
                    ? DATAROOM_FOLDER_MAP[selectedItems[0].folderId]?.shortLabel
                    : "Custom_Package",
              }),
            });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setExportError(err.error || "Could not generate Data Room ZIP archive.");
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") || "";
      const match = disposition.match(/filename="([^"]+)"/);
      const fileName = match?.[1] || `${project.code}_DataRoom.zip`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExportingZip(null);
    }
  }

  function openExternalPackageComposer() {
    if (selectedItems.length === 0) return;
    const folderShortNames = Array.from(
      new Set(
        selectedItems.map((i) => DATAROOM_FOLDER_MAP[i.folderId]?.shortLabel ?? i.categoryLabel)
      )
    );
    const titleHint =
      folderShortNames.length <= 2
        ? folderShortNames.join(" & ")
        : `${folderShortNames.slice(0, 2).join(", ")} + ${folderShortNames.length - 2} more`;

    setPackageTitle(`${project.name} — ${titleHint} Package`);
    setPackageMessage(
      `Please find our packaged deal files (${selectedItems.length} item${
        selectedItems.length === 1 ? "" : "s"
      }) for ${project.name} (${project.address}, ${project.city}, ${project.region}). You can view individual files or download the entire folder package directly from Archeon without creating an account.`
    );
    setIncludeGuarantors(selectedItems.some((i) => i.kind === "GUARANTOR_FILE"));
    setPackageError(null);
    setCreatedPackage(null);
    setShowExternalComposer(true);
  }

  async function handleSendExternalPackage(e: React.FormEvent) {
    e.preventDefault();
    if (!recipientFirm.trim() || !recipientEmail.trim() || !packageTitle.trim()) return;
    setSendingPackage(true);
    setPackageError(null);
    try {
      // Documents and portfolio records ("pr:<id>") go into sharedDocumentIds; guarantor files toggle includeGuarantors
      const shareableIds = selectedItems
        .filter((i) => i.kind === "DOCUMENT" || i.kind === "PORTFOLIO_RECORD")
        .map((i) => i.selectionKey);

      const requestedItems = requestedBackInput
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((title) => ({ title }));

      const res = await fetch(`/api/projects/${project.id}/share-packages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientRole,
          recipientFirm: recipientFirm.trim(),
          recipientName: recipientName.trim() || undefined,
          recipientEmail: recipientEmail.trim(),
          packageTitle: packageTitle.trim(),
          message: packageMessage.trim() || undefined,
          sharedDocumentIds: shareableIds,
          requestedItems,
          allowExternalUploads,
          includeGuarantors:
            includeGuarantors || selectedItems.some((i) => i.kind === "GUARANTOR_FILE"),
          expiresInDays: Number(expiresInDays) || 30,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPackageError(data.error || "Failed to create external share package.");
        return;
      }

      setCreatedPackage({
        id: data.package.id,
        token: data.package.token,
        packageTitle: data.package.packageTitle,
        recipientFirm: data.package.recipientFirm,
        recipientEmail: data.package.recipientEmail,
        fileCount: selectedItems.length,
      });
      setRecipientFirm("");
      setRecipientName("");
      setRecipientEmail("");
      setRequestedBackInput("");
      await onRefresh();
    } finally {
      setSendingPackage(false);
    }
  }

  function getShareUrl(token: string) {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/share/${token}`;
    }
    return `/share/${token}`;
  }

  async function copyShareLink(id: string, token: string) {
    const url = getShareUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Fallback ignored
    }
  }

  const activeFolderMeta =
    activeFolder === "ALL" ? null : DATAROOM_FOLDER_MAP[activeFolder];
  const externalPackages = project.externalSharePackages ?? [];

  return (
    <div className="space-y-5">
      {/* Top Header & Full Data Room Export Bar */}
      <section className="arch-card rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2">
            <FolderTree className="w-4 h-4 text-pine" />
            <span className="font-mono text-[11px] uppercase tracking-wider text-pine font-medium">
              Computer-Ready Data Room · Folder Explorer &amp; External Packager
            </span>
          </div>
          <h2 className="text-lg font-semibold text-ink">
            All Project Files Organized in Standard Deal Folders
          </h2>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Browse every uploaded document, lease, utility bill, property tax notice, and guarantor
            file in desktop folder layout. Export the entire data room to your computer as a{" "}
            <span className="font-mono text-ink font-medium">.zip</span>, or check specific files
            (e.g., Utility Bills, Property Tax, Purchase &amp; Sale Agreement) to package and send
            to a non-connected party through Archeon.
          </p>
        </div>

        <div className="flex flex-col items-start lg:items-end gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {onOpenVaultUpload && (
              <button
                type="button"
                onClick={onOpenVaultUpload}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-pine hover:text-pine transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Upload More Files
              </button>
            )}
            <button
              type="button"
              id="export-full-dataroom-btn"
              disabled={exportingZip !== null || allItems.length === 0}
              onClick={() => handleDownloadZip("FULL")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50 transition-colors shadow-xs"
            >
              <HardDriveDownload className="w-4 h-4" />
              {exportingZip === "FULL"
                ? "Building Data Room ZIP..."
                : `Export Full Data Room (.zip · ${allItems.length})`}
            </button>
          </div>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted cursor-pointer">
            <input
              type="checkbox"
              checked={includePriorVersions}
              onChange={(e) => setIncludePriorVersions(e.target.checked)}
              className="rounded border-hairline accent-pine"
            />
            Include prior file versions inside{" "}
            <span className="font-mono text-ink-secondary">_Version_Archive/</span>
          </label>
        </div>
      </section>

      {/* Zero-Copy Google Drive & OneDrive / SharePoint Connector */}
      <CloudDriveConnectorBar project={project} onRefresh={onRefresh} />

      {exportError && (
        <div className="p-3 rounded-lg bg-[#fbeae7] border border-[#e6b9b1] text-xs text-[#a63a2b] font-medium">
          {exportError}
        </div>
      )}

      {/* Selection & Packaging Action Bar */}
      <section className="arch-card rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <Package className="w-4 h-4 text-pine" />
              Custom Package Builder:
            </span>
            <span
              className={`font-mono text-[11px] px-2 py-0.5 rounded font-semibold ${
                selectedItems.length > 0
                  ? "bg-pine text-white"
                  : "bg-subtle text-ink-secondary"
              }`}
            >
              {selectedItems.length} of {allItems.length} selected
              {selectedFolderCount > 0
                ? ` · ${selectedFolderCount} folder${selectedFolderCount === 1 ? "" : "s"}`
                : ""}
            </span>

            <div className="flex flex-wrap items-center gap-1.5 pl-1">
              <button
                type="button"
                onClick={() => applyQuickPack("OPS_APS")}
                className="px-2 py-1 rounded text-[11px] font-medium bg-canvas border border-hairline text-ink-secondary hover:border-pine hover:text-pine"
              >
                + Utilities, Tax &amp; APS
              </button>
              <button
                type="button"
                onClick={() => applyQuickPack("LENDER")}
                className="px-2 py-1 rounded text-[11px] font-medium bg-canvas border border-hairline text-ink-secondary hover:border-pine hover:text-pine"
              >
                + Lender Package
              </button>
              <button
                type="button"
                onClick={() => applyQuickPack("OPS")}
                className="px-2 py-1 rounded text-[11px] font-medium bg-canvas border border-hairline text-ink-secondary hover:border-pine hover:text-pine"
              >
                + Leases &amp; Bills
              </button>
              <button
                type="button"
                onClick={() => applyQuickPack("ALL")}
                className="px-2 py-1 rounded text-[11px] font-medium text-ink-muted hover:text-ink underline"
              >
                Select All
              </button>
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    applyQuickPack("CLEAR");
                    setShowExternalComposer(false);
                  }}
                  className="px-2 py-1 rounded text-[11px] font-medium text-ink-muted hover:text-[#a63a2b] underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={selectedItems.length === 0 || exportingZip !== null}
              onClick={() => handleDownloadZip("SELECTED")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-surface border border-hairline text-ink hover:border-pine hover:text-pine disabled:opacity-45 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              {exportingZip === "SELECTED"
                ? "Exporting ZIP..."
                : `Download Selected (.zip)`}
            </button>
            <button
              type="button"
              id="send-selected-nonconnected-btn"
              disabled={selectedItems.length === 0}
              onClick={openExternalPackageComposer}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-45 transition-colors shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              Export Package to Non-Connected Party
            </button>
          </div>
        </div>

        {/* Selected Items Removable Chips Preview */}
        {selectedItems.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-hairline/70">
            <span className="text-[11px] text-ink-muted mr-1">Packaged items:</span>
            {selectedItems.slice(0, 12).map((item) => (
              <span
                key={item.selectionKey}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-pine-soft/75 border border-[#c3dad2] text-[11px] text-pine font-medium"
              >
                <span className="truncate max-w-[180px]">{item.title}</span>
                <button
                  type="button"
                  onClick={() => toggleItem(item.selectionKey)}
                  className="hover:text-[#a63a2b]"
                  aria-label={`Remove ${item.title} from selection`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            {selectedItems.length > 12 && (
              <span className="text-[11px] font-mono text-ink-muted">
                +{selectedItems.length - 12} more
              </span>
            )}
          </div>
        )}
      </section>

      {/* Created External Package Confirmation Banner */}
      {createdPackage && (
        <section className="arch-card rounded-xl p-5 border-l-4 border-l-pine bg-pine-soft/35 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-pine inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Package Ready for Non-Connected Party — {createdPackage.recipientFirm}
              </p>
              <p className="text-sm font-semibold text-ink">{createdPackage.packageTitle}</p>
              <p className="text-xs text-ink-secondary">
                {createdPackage.fileCount} file{createdPackage.fileCount === 1 ? "" : "s"} packaged
                for <strong>{createdPackage.recipientEmail}</strong>. They can inspect every item
                and download the complete folder <span className="font-mono">.zip</span> with no
                Archeon login required.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreatedPackage(null)}
              className="text-xs text-ink-muted hover:text-ink"
            >
              Dismiss
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <code className="text-[11px] font-mono px-2.5 py-1.5 rounded bg-surface border border-hairline text-ink break-all">
              {getShareUrl(createdPackage.token)}
            </code>
            <button
              type="button"
              onClick={() => copyShareLink(createdPackage.id, createdPackage.token)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
            >
              {copiedId === createdPackage.id ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Secure Link
                </>
              )}
            </button>
            <a
              href={`/share/${createdPackage.token}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-surface border border-hairline text-ink hover:border-pine hover:text-pine"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Guest Portal
            </a>
            <a
              href={`mailto:${encodeURIComponent(
                createdPackage.recipientEmail
              )}?subject=${encodeURIComponent(
                createdPackage.packageTitle
              )}&body=${encodeURIComponent(
                `Hello,\n\nI have shared a packaged data room for ${project.name} (${createdPackage.fileCount} files) through Archeon. You can view the files or download the complete folder ZIP here (no login required):\n\n${getShareUrl(
                  createdPackage.token
                )}\n\nBest regards,\n${project.sponsorContact}\n${project.sponsorName}`
              )}`}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-pine"
            >
              <Mail className="w-3.5 h-3.5" />
              Email Link
            </a>
          </div>
        </section>
      )}

      {/* Inline Composer: Export Selected Package to Non-Connected Party through Archeon */}
      {showExternalComposer && selectedItems.length > 0 && (
        <form
          onSubmit={handleSendExternalPackage}
          className="arch-card rounded-xl p-5 sm:p-6 border border-pine/45 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-semibold">
                Archeon Off-Platform Export · {selectedItems.length} Selected File
                {selectedItems.length === 1 ? "" : "s"}
              </p>
              <h3 className="text-base font-semibold text-ink mt-0.5">
                Send Packaged Files to a Non-Connected Party
              </h3>
              <p className="text-xs text-ink-muted">
                Generates a private, tracked Archeon portal link where the recipient can view your
                selected files, download them as a computer-ready folder{" "}
                <span className="font-mono">.zip</span>, and optionally upload files back to your
                Vault.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowExternalComposer(false)}
              className="text-xs text-ink-muted hover:text-ink"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Recipient Party Role
              </label>
              <select
                value={recipientRole}
                onChange={(e) => setRecipientRole(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              >
                <optgroup label="External / Non-Connected Parties">
                  {EXTRA_EXTERNAL_ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Canadian CRE Service Disciplines">
                  {SERVICE_CATEGORY_LIST.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.shortLabel}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Firm / Organization *
              </label>
              <input
                required
                value={recipientFirm}
                onChange={(e) => setRecipientFirm(e.target.value)}
                placeholder="e.g., TD Commercial, BDO, Prospective Buyer"
                className="w-full px-2.5 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Contact Name
              </label>
              <input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g., Jordan Patel"
                className="w-full px-2.5 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Recipient Email *
              </label>
              <input
                required
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="name@firm.ca"
                className="w-full px-2.5 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Package Title *
              </label>
              <input
                required
                value={packageTitle}
                onChange={(e) => setPackageTitle(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Link Expires In
              </label>
              <select
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(Number(e.target.value))}
                className="w-full px-2.5 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              >
                <option value={7}>7 days</option>
                <option value={14}>14 days</option>
                <option value={30}>30 days</option>
                <option value={60}>60 days</option>
                <option value={90}>90 days</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Cover Message (shown at top of recipient&apos;s package)
              </label>
              <textarea
                rows={2}
                value={packageMessage}
                onChange={(e) => setPackageMessage(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Request Return Files (optional — one item per line)
              </label>
              <textarea
                rows={2}
                value={requestedBackInput}
                onChange={(e) => setRequestedBackInput(e.target.value)}
                placeholder={"e.g., Financing Term Sheet\nSigned NDA / Reliance Letter"}
                className="w-full px-2.5 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={allowExternalUploads}
                onChange={(e) => setAllowExternalUploads(e.target.checked)}
                className="rounded border-hairline accent-pine"
              />
              Allow recipient to upload return files into my Project Vault
            </label>
            {(project.projectGuarantors?.length ?? 0) > 0 && (
              <label className="inline-flex items-center gap-2 text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeGuarantors}
                  onChange={(e) => setIncludeGuarantors(e.target.checked)}
                  className="rounded border-hairline accent-pine"
                />
                Include attached Guarantor profiles ({project.projectGuarantors?.length})
              </label>
            )}
          </div>

          {packageError && (
            <p className="text-xs text-[#a63a2b] font-medium">{packageError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-hairline">
            <button
              type="button"
              onClick={() => setShowExternalComposer(false)}
              className="px-3 py-2 text-xs text-ink-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sendingPackage}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingPackage
                ? "Creating Package..."
                : `Create & Export ${selectedItems.length}-File Package`}
            </button>
          </div>
        </form>
      )}

      {/* Two-Pane Computer-Style Folder Explorer */}
      <section className="arch-card rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Sidebar: Desktop Folder Tree */}
        <aside className="lg:col-span-4 bg-canvas border-b lg:border-b-0 lg:border-r border-hairline p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-hairline">
            <div className="flex items-center gap-2 min-w-0">
              <FolderOpen className="w-4 h-4 text-pine shrink-0" />
              <span className="font-mono text-xs font-semibold text-ink truncate">
                {project.code}_DataRoom/
              </span>
            </div>
            <span className="font-mono text-[11px] text-ink-muted shrink-0">
              {allItems.length} files
            </span>
          </div>

          <div className="space-y-1">
            {/* Root "All Folders" Row */}
            <button
              type="button"
              onClick={() => setActiveFolder("ALL")}
              className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                activeFolder === "ALL"
                  ? "bg-pine text-white font-semibold"
                  : "text-ink hover:bg-subtle"
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <FolderTree className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">All Folders (Root)</span>
              </span>
              <span
                className={`font-mono text-[11px] px-1.5 py-0.5 rounded shrink-0 ${
                  activeFolder === "ALL"
                    ? "bg-white/20 text-white"
                    : "bg-surface border border-hairline text-ink-secondary"
                }`}
              >
                {allItems.length}
              </span>
            </button>

            {/* Numbered Deal Folders */}
            {DATAROOM_FOLDERS.map((folder) => {
              const folderItems = itemsByFolder.get(folder.id) ?? [];
              const checkedCount = folderItems.filter((i) =>
                selectedKeys.has(i.selectionKey)
              ).length;
              const allChecked =
                folderItems.length > 0 && checkedCount === folderItems.length;
              const isPartial = checkedCount > 0 && checkedCount < folderItems.length;
              const isActive = activeFolder === folder.id;

              return (
                <div
                  key={folder.id}
                  className={`rounded-lg flex items-center gap-2 px-2 py-1.5 transition-colors ${
                    isActive
                      ? "bg-pine-soft border border-[#c3dad2]"
                      : "hover:bg-subtle border border-transparent"
                  }`}
                >
                  <input
                    type="checkbox"
                    aria-label={`Select all files in ${folder.label}`}
                    disabled={folderItems.length === 0}
                    checked={allChecked}
                    ref={(el) => {
                      if (el) el.indeterminate = isPartial;
                    }}
                    onChange={() => toggleFolderSelection(folder.id)}
                    className="rounded border-hairline accent-pine shrink-0 cursor-pointer disabled:opacity-35"
                  />
                  <button
                    type="button"
                    onClick={() => setActiveFolder(folder.id)}
                    className="flex-1 min-w-0 text-left flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isActive ? (
                        <FolderOpen className="w-4 h-4 text-pine shrink-0" />
                      ) : (
                        <Folder
                          className={`w-4 h-4 shrink-0 ${
                            folderItems.length > 0 ? "text-brass" : "text-ink-muted"
                          }`}
                        />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-xs truncate ${
                            isActive ? "font-semibold text-pine" : "font-medium text-ink"
                          }`}
                        >
                          {folder.label}
                        </p>
                        <p className="font-mono text-[10px] text-ink-muted truncate">
                          /{folder.folderName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {checkedCount > 0 && (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-pine text-white font-semibold">
                          {checkedCount}✓
                        </span>
                      )}
                      <span
                        className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${
                          folderItems.length > 0
                            ? "bg-surface border border-hairline text-ink-secondary"
                            : "text-ink-muted"
                        }`}
                      >
                        {folderItems.length}
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right Main Pane: Explorer Breadcrumb + File List */}
        <div className="lg:col-span-8 flex flex-col">
          {/* Explorer Address Bar & Search */}
          <div className="p-4 border-b border-hairline bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1 text-xs font-mono text-ink-muted flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveFolder("ALL")}
                  className="hover:text-pine hover:underline"
                >
                  {project.code}_DataRoom
                </button>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                <span className="text-ink font-semibold truncate">
                  {activeFolderMeta ? activeFolderMeta.folderName : "All_Folders"}
                </span>
              </div>
              {activeFolderMeta && (
                <p className="text-[11px] text-ink-muted">{activeFolderMeta.description}</p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search utility, tax, APS..."
                  className="pl-8 pr-2.5 py-1.5 text-xs rounded-md border border-hairline bg-canvas text-ink w-48 sm:w-56 focus:outline-none focus:border-pine"
                />
              </div>
              {visibleItems.length > 0 && (
                <button
                  type="button"
                  onClick={selectAllVisible}
                  className="px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-canvas border border-hairline text-ink-secondary hover:border-pine hover:text-pine whitespace-nowrap"
                >
                  Check View ({visibleItems.length})
                </button>
              )}
            </div>
          </div>

          {/* File Explorer Table Rows */}
          {visibleItems.length === 0 ? (
            <div className="p-10 text-center space-y-2 text-xs text-ink-muted">
              <Folder className="w-7 h-7 mx-auto text-ink-muted/60" />
              <p className="font-medium text-ink-secondary">
                {searchQuery.trim()
                  ? `No files match "${searchQuery}".`
                  : "This folder is empty."}
              </p>
              {onOpenVaultUpload && !searchQuery.trim() && (
                <button
                  type="button"
                  onClick={onOpenVaultUpload}
                  className="inline-flex items-center gap-1 text-pine font-semibold hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Upload files in Portfolio Vault
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {visibleItems.map((item) => {
                const isSelected = selectedKeys.has(item.selectionKey);
                const isExpanded = expandedItemKey === item.selectionKey;
                const folderMeta = DATAROOM_FOLDER_MAP[item.folderId];

                return (
                  <div
                    key={item.selectionKey}
                    className={`px-4 py-3 transition-colors ${
                      isSelected ? "bg-pine-soft/35" : "hover:bg-canvas/70"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleItem(item.selectionKey)}
                        aria-label={`Select ${item.title}`}
                        className="mt-1 rounded border-hairline accent-pine shrink-0 cursor-pointer"
                      />

                      <div className="mt-0.5">{getFileIcon(item.fileName)}</div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedItemKey(isExpanded ? null : item.selectionKey)
                            }
                            className="text-xs font-semibold text-ink hover:text-pine text-left truncate max-w-full"
                          >
                            {item.title}
                          </button>
                          <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-pine-soft text-pine">
                            v{item.versionNumber}
                          </span>
                          {item.versionCount > 1 && (
                            <span className="font-mono text-[10px] text-ink-muted">
                              ({item.versionCount} revisions)
                            </span>
                          )}
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-subtle text-ink-secondary">
                            {item.categoryLabel}
                          </span>
                          {(item.storageProvider === "GOOGLE_DRIVE" ||
                            item.storageProvider === "ONEDRIVE") && (
                            <span
                              title="Zero-Copy link: file stays in your cloud drive and is never downloaded to Archeon storage"
                              className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-pine-soft/70 border border-pine/20 text-pine font-medium"
                            >
                              <Cloud className="w-2.5 h-2.5" />
                              {item.storageProvider === "GOOGLE_DRIVE"
                                ? "Google Drive · Zero-Copy"
                                : "OneDrive · Zero-Copy"}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-ink-muted">
                          <span className="font-mono text-ink-secondary truncate max-w-[260px]">
                            {activeFolder === "ALL"
                              ? `${folderMeta?.order}_${item.exportFileName}`
                              : item.exportFileName}
                          </span>
                          {activeFolder === "ALL" && (
                            <button
                              type="button"
                              onClick={() => setActiveFolder(item.folderId)}
                              className="text-[10px] text-pine hover:underline"
                            >
                              {folderMeta?.shortLabel}
                            </button>
                          )}
                          <span>· {item.sourceLabel}</span>
                          <span>· {formatDate(item.updatedAt)}</span>
                        </div>

                        {isExpanded && (
                          <div className="mt-2 p-2.5 rounded-md bg-canvas border border-hairline text-xs text-ink-secondary space-y-1">
                            <p className="leading-relaxed">{item.summary}</p>
                            {item.latestChangeNote && (
                              <p className="text-[11px] text-ink-muted">
                                <span className="font-mono text-pine font-medium">
                                  Latest note (v{item.versionNumber}):
                                </span>{" "}
                                {item.latestChangeNote}
                              </p>
                            )}
                            {item.externalFolderPath && (
                              <p className="text-[10px] font-mono text-pine">
                                Hosted in{" "}
                                {item.storageProvider === "GOOGLE_DRIVE"
                                  ? "Google Drive"
                                  : "OneDrive / SharePoint"}{" "}
                                (Zero-Copy): {item.externalFolderPath}
                              </p>
                            )}
                            <p className="text-[10px] font-mono text-ink-muted">
                              Export path: {project.code}_DataRoom/{item.folderId}/
                              {item.exportFileName}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.fileUrl ? (
                          <a
                            href={item.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            title={`Download ${item.fileName || item.exportFileName}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-surface border border-hairline text-pine hover:border-pine"
                          >
                            <Download className="w-3 h-3" />
                            File
                          </a>
                        ) : item.externalWebUrl ? (
                          <a
                            href={item.externalWebUrl}
                            target="_blank"
                            rel="noreferrer"
                            title={`Open original file in ${
                              item.storageProvider === "GOOGLE_DRIVE"
                                ? "Google Drive"
                                : "OneDrive / SharePoint"
                            } (Zero-Copy)`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-surface border border-pine/30 text-pine hover:border-pine"
                          >
                            <ExternalLink className="w-3 h-3" />
                            {item.storageProvider === "GOOGLE_DRIVE"
                              ? "Drive"
                              : "OneDrive"}
                          </a>
                        ) : (
                          <span
                            title="Included as a formatted summary sheet inside ZIP exports"
                            className="text-[10px] font-mono px-2 py-1 rounded bg-canvas border border-hairline text-ink-muted"
                          >
                            Sheet
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Sent Non-Connected Party Packages Tracker */}
      {externalPackages.length > 0 && (
        <section className="arch-card rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-semibold">
                Exported Archeon Packages Sent to Non-Connected Parties
              </p>
              <h3 className="text-sm font-semibold text-ink">
                {externalPackages.length} Active Share Link
                {externalPackages.length === 1 ? "" : "s"}
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {externalPackages.map((pkg) => {
              const count = parseJsonArray(pkg.sharedDocumentIds).length;
              return (
                <div
                  key={pkg.id}
                  className="p-3.5 rounded-lg bg-canvas border border-hairline flex flex-col justify-between gap-2.5 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink truncate">
                        {pkg.recipientFirm}
                      </span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-pine-soft text-pine font-semibold shrink-0">
                        {pkg.status}
                      </span>
                    </div>
                    <p className="text-ink-secondary font-medium truncate">{pkg.packageTitle}</p>
                    <p className="text-[11px] text-ink-muted">
                      {pkg.recipientEmail} · {count} file{count === 1 ? "" : "s"} · Sent{" "}
                      {formatDate(pkg.sentAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-hairline/70">
                    <button
                      type="button"
                      onClick={() => copyShareLink(pkg.id, pkg.token)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-surface border border-hairline text-ink hover:border-pine hover:text-pine"
                    >
                      {copiedId === pkg.id ? (
                        <>
                          <Check className="w-3 h-3 text-pine" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy Link
                        </>
                      )}
                    </button>
                    <a
                      href={`/share/${pkg.token}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-surface border border-hairline text-pine hover:border-pine"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open Portal
                    </a>
                    <a
                      href={`/api/share/${pkg.token}/export`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-surface border border-hairline text-ink-secondary hover:border-pine hover:text-pine"
                    >
                      <Download className="w-3 h-3" />
                      ZIP
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
