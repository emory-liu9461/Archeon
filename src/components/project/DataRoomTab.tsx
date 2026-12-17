"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  FolderLock,
  History,
  Landmark,
  Lock,
  Plus,
  Receipt,
  RotateCcw,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LIST,
  formatCurrency,
  formatDate,
  parseJsonArray,
  type ServiceCategory,
} from "@/lib/constants";
import {
  DOCUMENT_TYPE_CATALOG,
  DOCUMENT_TYPE_MAP,
  SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES,
  getProviderFileChecklist,
  isServiceProviderUploadDoc,
  parseProviderRequestedChecklist,
  type DocumentType,
} from "@/lib/information-exchange";
import {
  FILE_ACCESS_SCOPE_OPTIONS,
  formatCategoryNames,
} from "@/lib/interparty-routing";
import { parseProjectDocumentText } from "@/lib/document-parser";
import { StatusBadge } from "@/components/ui";
import {
  ExternalSharePackagesPanel,
  type ExternalPackagePrefill,
} from "./ExternalSharePackagesPanel";
import type {
  SerializedGuarantorProfile,
  SerializedProject,
  SerializedProjectDocument,
} from "./types";

interface DataRoomTabProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
  initialDiscipline?: ServiceCategory | "ALL";
  prefillDocType?: DocumentType | null;
  editDocId?: string | null;
  onConsumeIntent?: () => void;
  externalPackagePrefill?: ExternalPackagePrefill | null;
  onConsumeExternalPrefill?: () => void;
}

export function DataRoomTab({
  project,
  onRefresh,
  initialDiscipline,
  prefillDocType,
  editDocId,
  onConsumeIntent,
  externalPackagePrefill,
  onConsumeExternalPrefill,
}: DataRoomTabProps) {
  const [disciplineView, setDisciplineView] = useState<string>(initialDiscipline || "ALL");
  const [showAddForm, setShowAddForm] = useState(false);

  // Reusable Guarantor Profile attachment state
  const [savedGuarantors, setSavedGuarantors] = useState<SerializedGuarantorProfile[]>([]);
  const [showAttachGuarantor, setShowAttachGuarantor] = useState(false);
  const [selectedGuarantorId, setSelectedGuarantorId] = useState("");
  const [guaranteeType, setGuaranteeType] = useState("LIMITED_RECOURSE");
  const [guaranteePct, setGuaranteePct] = useState("50");
  const [attachingGuarantor, setAttachingGuarantor] = useState(false);

  useEffect(() => {
    fetch("/api/guarantors", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.guarantors) setSavedGuarantors(data.guarantors);
      })
      .catch(() => {});
  }, []);

  async function handleAttachGuarantor() {
    if (!selectedGuarantorId) return;
    setAttachingGuarantor(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/guarantors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guarantorId: selectedGuarantorId,
          guaranteeType,
          guaranteePct: guaranteePct ? Number(guaranteePct) : null,
          shareWithLenders: true,
        }),
      });
      if (res.ok) {
        setShowAttachGuarantor(false);
        setSelectedGuarantorId("");
        await onRefresh();
      }
    } finally {
      setAttachingGuarantor(false);
    }
  }

  async function handleDetachGuarantor(guarantorId: string) {
    setBusyId(`guar-${guarantorId}`);
    try {
      await fetch(
        `/api/projects/${project.id}/guarantors?guarantorId=${encodeURIComponent(guarantorId)}`,
        { method: "DELETE" }
      );
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  // New document form state
  const [docType, setDocType] = useState<DocumentType>("RENT_ROLL_T12");
  const [title, setTitle] = useState(DOCUMENT_TYPE_MAP.RENT_ROLL_T12.label);
  const [summaryData, setSummaryData] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    DOCUMENT_TYPE_MAP.RENT_ROLL_T12.relevantCategories
  );
  const [shareWithInvited, setShareWithInvited] = useState(true);
  const [accessScope, setAccessScope] = useState<string>(
    project.defaultFileAccess || "DISCIPLINE_SCOPED"
  );
  const [allowDownload, setAllowDownload] = useState(true);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [parsedBanner, setParsedBanner] = useState<string | null>(null);
  const [savingNew, setSavingNew] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSummary, setEditSummary] = useState("");
  const [editStatus, setEditStatus] = useState("PROVIDED");
  const [editFile, setEditFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Document version control state (v2, v3, ... + history drawer + non-destructive restore)
  const [versioningDocId, setVersioningDocId] = useState<string | null>(null);
  const [newVersionFile, setNewVersionFile] = useState<File | null>(null);
  const [newVersionNote, setNewVersionNote] = useState("");
  const [newVersionSummary, setNewVersionSummary] = useState("");
  const [uploadingVersion, setUploadingVersion] = useState(false);
  const [versionError, setVersionError] = useState<string | null>(null);
  const [expandedHistoryDocId, setExpandedHistoryDocId] = useState<string | null>(null);
  const [restoringVersionId, setRestoringVersionId] = useState<string | null>(null);

  const docs = useMemo(() => project.documents ?? [], [project.documents]);

  // Active service provider roles configured on this project
  const projectRoleCategories = useMemo(() => {
    const seen = new Set<ServiceCategory>();
    for (const req of project.requirements) {
      const cat = req.category as ServiceCategory;
      if (SERVICE_CATEGORIES[cat]) seen.add(cat);
    }
    return Array.from(seen);
  }, [project.requirements]);

  // Handle deep-link intents from MatchingTab ("Upload & Share" or "Provide Info")
  useEffect(() => {
    if (!initialDiscipline && !prefillDocType && !editDocId) return;
    if (initialDiscipline) {
      setDisciplineView(initialDiscipline);
    }
    if (editDocId) {
      const target = docs.find((d) => d.id === editDocId);
      if (target) {
        setShowAddForm(false);
        setEditingId(target.id);
        setEditSummary(target.summaryData);
        setEditStatus(target.status === "REQUESTED" ? "PROVIDED" : target.status);
        setEditFile(null);
      }
    } else if (prefillDocType && DOCUMENT_TYPE_MAP[prefillDocType]) {
      const meta = DOCUMENT_TYPE_MAP[prefillDocType];
      setDocType(prefillDocType);
      setTitle(meta.label);
      const cats =
        initialDiscipline &&
        initialDiscipline !== "ALL" &&
        !meta.relevantCategories.includes(initialDiscipline)
          ? [...meta.relevantCategories, initialDiscipline]
          : meta.relevantCategories;
      setSelectedCategories(cats);
      setShareWithInvited(true);
      setAccessScope(
        project.defaultFileAccess === "OWNER_ONLY"
          ? "DISCIPLINE_SCOPED"
          : project.defaultFileAccess || "DISCIPLINE_SCOPED"
      );
      setShowAddForm(true);
    }
    onConsumeIntent?.();
  }, [initialDiscipline, prefillDocType, editDocId, docs, project.defaultFileAccess, onConsumeIntent]);

  function isDocVisibleToRole(doc: SerializedProjectDocument, role: string): boolean {
    const scope = doc.accessScope || project.defaultFileAccess || "DISCIPLINE_SCOPED";
    if (scope === "OWNER_ONLY") return false;
    if (scope === "OWNER_AND_PM") return role === "PROPERTY_MANAGER";
    if (!doc.shareWithInvited) return false;
    if (scope === "ALL_PARTIES") return true;
    return (
      parseJsonArray(doc.relevantCategories).includes(role) ||
      parseJsonArray(doc.autoRoutedTo).includes(role)
    );
  }

  const filteredDocs =
    disciplineView === "ALL"
      ? docs
      : docs.filter((d) => isDocVisibleToRole(d, disciplineView));

  const selectedChecklist = useMemo(() => {
    if (disciplineView === "ALL" || !SERVICE_CATEGORIES[disciplineView as ServiceCategory]) {
      return [];
    }
    return getProviderFileChecklist(
      disciplineView as ServiceCategory,
      docs,
      project.defaultFileAccess || "DISCIPLINE_SCOPED",
      project.dealType
    );
  }, [disciplineView, docs, project.defaultFileAccess, project.dealType]);

  const roleReadinessSummary = useMemo(() => {
    return projectRoleCategories.map((cat) => {
      const checklist = getProviderFileChecklist(
        cat,
        docs,
        project.defaultFileAccess || "DISCIPLINE_SCOPED",
        project.dealType
      );
      const shared = checklist.filter((i) => i.state === "SHARED").length;
      return {
        category: cat,
        label: SERVICE_CATEGORIES[cat]?.shortLabel ?? cat,
        shared,
        total: checklist.length,
      };
    });
  }, [projectRoleCategories, docs, project.defaultFileAccess, project.dealType]);

  const readyCount = docs.filter(
    (d) => (d.status === "PROVIDED" || d.status === "VERIFIED") && d.shareWithInvited
  ).length;
  const requestedCount = docs.filter((d) => d.status === "REQUESTED").length;
  const readinessPct = docs.length > 0 ? Math.round((readyCount / docs.length) * 100) : 0;

  const portfolioRecords = project.portfolioRecords ?? [];
  const leases = portfolioRecords.filter((r) => r.recordType === "LEASE");
  const bills = portfolioRecords.filter((r) => r.recordType === "OPERATING_BILL");

  function openPrefilledAddForm(targetDocType: DocumentType, targetRole?: ServiceCategory) {
    const meta = DOCUMENT_TYPE_MAP[targetDocType];
    if (!meta) return;
    setDocType(targetDocType);
    setTitle(meta.label);
    const cats =
      targetRole && !meta.relevantCategories.includes(targetRole)
        ? [...meta.relevantCategories, targetRole]
        : meta.relevantCategories;
    setSelectedCategories(cats);
    setShareWithInvited(true);
    setAccessScope(
      project.defaultFileAccess === "OWNER_ONLY"
        ? "DISCIPLINE_SCOPED"
        : project.defaultFileAccess || "DISCIPLINE_SCOPED"
    );
    setShowAddForm(true);
  }

  async function quickShareDocWithRole(docId: string, role: ServiceCategory) {
    const doc = docs.find((d) => d.id === docId);
    if (!doc) return;
    const existingCats = parseJsonArray(doc.relevantCategories);
    const nextCats = existingCats.includes(role) ? existingCats : [...existingCats, role];
    const nextScope =
      doc.accessScope === "OWNER_ONLY" || doc.accessScope === "OWNER_AND_PM"
        ? "DISCIPLINE_SCOPED"
        : doc.accessScope || "DISCIPLINE_SCOPED";
    await updateDocPermission(docId, {
      relevantCategories: nextCats,
      accessScope: nextScope,
      shareWithInvited: true,
    });
  }

  async function toggleDocPartyAccess(doc: SerializedProjectDocument, role: string) {
    const existingCats = parseJsonArray(doc.relevantCategories);
    const hasRole = existingCats.includes(role);
    const nextCats = hasRole
      ? existingCats.filter((c) => c !== role)
      : [...existingCats, role];
    await updateDocPermission(doc.id, {
      relevantCategories: nextCats,
      accessScope: "DISCIPLINE_SCOPED",
      shareWithInvited: nextCats.length > 0,
    });
  }

  function handleSelectDocType(nextType: DocumentType) {
    setDocType(nextType);
    const meta = DOCUMENT_TYPE_MAP[nextType];
    if (meta) {
      setTitle(meta.label);
      setSelectedCategories(meta.relevantCategories);
    }
  }

  function toggleCategory(cat: string) {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  }

  async function handleFilesSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList);
    setUploadFiles((prev) => {
      const existingKeys = new Set(prev.map((f) => `${f.name}:${f.size}`));
      const merged = [...prev];
      for (const f of incoming) {
        const key = `${f.name}:${f.size}`;
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          merged.push(f);
        }
      }
      return merged;
    });

    // Auto-fill summary from first structured text/CSV file if summary is currently empty
    const firstStructured = incoming.find((f) => /\.(csv|tsv|txt|json)$/i.test(f.name));
    if (firstStructured && !summaryData.trim()) {
      const text = await firstStructured.text();
      const extracted = parseProjectDocumentText(firstStructured.name, text);
      if (extracted.generatedSummary) {
        setSummaryData(extracted.generatedSummary);
        setParsedBanner(
          `Auto-filled summary from ${firstStructured.name}. To update Project Profile statistics separately, use the Project Statistics tab.`
        );
      }
    }
  }

  function removeSelectedFile(idx: number) {
    setUploadFiles((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleCreateDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!summaryData.trim() && uploadFiles.length === 0) return;
    setSavingNew(true);
    try {
      const fd = new FormData();
      const meta = DOCUMENT_TYPE_MAP[docType];
      const baseTitle = title.trim() || meta?.label || "Project Information Package";
      const hasExistingUploadedInCategory = docs.some(
        (d) => d.docType === docType && d.status !== "REQUESTED"
      );

      fd.append("docType", docType);
      fd.append("title", baseTitle);
      fd.append("status", uploadFiles.length > 0 ? "VERIFIED" : "PROVIDED");
      fd.append(
        "summaryData",
        summaryData.trim() ||
          (uploadFiles.length === 1
            ? `Uploaded ${uploadFiles[0].name} to ${meta?.shortLabel ?? docType}.`
            : `Uploaded ${uploadFiles.length} files to ${meta?.shortLabel ?? docType}.`)
      );
      fd.append("relevantCategories", JSON.stringify(selectedCategories));
      fd.append(
        "shareWithInvited",
        String(shareWithInvited && accessScope !== "OWNER_ONLY" && accessScope !== "OWNER_AND_PM")
      );
      fd.append("accessScope", accessScope);
      fd.append("allowDownload", String(allowDownload));
      fd.append("uploadedBy", project.sponsorContact);
      fd.append("uploadedByRole", "PROJECT_OWNER");
      if (hasExistingUploadedInCategory || uploadFiles.length > 1) {
        fd.append("alwaysCreateNew", "true");
      }
      for (const file of uploadFiles) {
        fd.append("files", file);
      }

      const res = await fetch(`/api/projects/${project.id}/documents`, {
        method: "POST",
        body: fd,
      });
      if (res.ok) {
        setShowAddForm(false);
        setSummaryData("");
        setUploadFiles([]);
        setParsedBanner(null);
        await onRefresh();
      }
    } finally {
      setSavingNew(false);
    }
  }

  function startEditing(doc: SerializedProjectDocument) {
    setVersioningDocId(null);
    setEditingId(doc.id);
    setEditSummary(doc.summaryData);
    setEditStatus(doc.status === "REQUESTED" ? "PROVIDED" : doc.status);
    setEditFile(null);
  }

  function openNewVersionForm(doc: SerializedProjectDocument) {
    if (versioningDocId === doc.id) {
      setVersioningDocId(null);
      return;
    }
    setEditingId(null);
    setVersioningDocId(doc.id);
    setNewVersionFile(null);
    setNewVersionNote("");
    setNewVersionSummary(doc.summaryData);
    setVersionError(null);
  }

  async function handleUploadNewVersion(doc: SerializedProjectDocument) {
    if (!newVersionFile && !newVersionNote.trim() && newVersionSummary.trim() === doc.summaryData) {
      setVersionError("Attach a revised file or enter a change note / updated summary.");
      return;
    }
    setUploadingVersion(true);
    setVersionError(null);
    try {
      const fd = new FormData();
      if (newVersionFile) fd.append("file", newVersionFile);
      if (newVersionNote.trim()) fd.append("changeNote", newVersionNote.trim());
      if (newVersionSummary.trim()) fd.append("summaryData", newVersionSummary.trim());
      fd.append("uploadedBy", project.sponsorContact);
      fd.append("uploadedByRole", "PROJECT_OWNER");

      const res = await fetch(`/api/documents/${doc.id}/versions`, {
        method: "POST",
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setVersionError(err.error || "Failed to publish new version.");
        return;
      }
      setVersioningDocId(null);
      setNewVersionFile(null);
      setNewVersionNote("");
      setNewVersionSummary("");
      setExpandedHistoryDocId(doc.id);
      await onRefresh();
    } finally {
      setUploadingVersion(false);
    }
  }

  async function handleRestoreVersion(docId: string, versionId: string) {
    setRestoringVersionId(versionId);
    try {
      const res = await fetch(`/api/documents/${docId}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restoreVersionId: versionId,
          uploadedBy: project.sponsorContact,
        }),
      });
      if (res.ok) {
        await onRefresh();
      }
    } finally {
      setRestoringVersionId(null);
    }
  }

  async function handleSaveEdit(docId: string) {
    setSavingEdit(true);
    try {
      const fd = new FormData();
      fd.append("summaryData", editSummary.trim());
      fd.append("status", editStatus);
      fd.append("uploadedBy", project.sponsorContact);
      if (editFile) {
        fd.append("file", editFile);
      }

      const res = await fetch(`/api/documents/${docId}`, {
        method: "PATCH",
        body: fd,
      });
      if (res.ok) {
        setEditingId(null);
        setEditFile(null);
        await onRefresh();
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function updateDocPermission(docId: string, patch: Record<string, unknown>) {
    setBusyId(docId);
    try {
      await fetch(`/api/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function deleteDoc(docId: string) {
    setBusyId(docId);
    try {
      await fetch(`/api/documents/${docId}`, { method: "DELETE" });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Information Exchange Readiness Header */}
      <section className="arch-card rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2">
            <FolderLock className="w-4 h-4 text-pine" />
            <span className="font-mono text-[11px] uppercase tracking-wider text-pine font-medium">
              Owner Information Exchange · Role-Filtered Data Room
            </span>
          </div>
          <h2 className="text-lg font-semibold text-ink">
            Publish deal information once — every Canadian specialist sees what matters to them
          </h2>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Lenders automatically see your Rent Roll, T12 NOI, Corporate LP/KYC package, and Sponsor
            Net Worth; Lawyers see your Executed APS, Corporate Docs, and Leases; Architects &
            Planners see your Survey and Zoning Extract.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 shrink-0">
          <div className="w-52 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-ink-secondary font-medium">Exchange Readiness</span>
              <span className="font-mono font-semibold text-ink tabular-nums">
                {readyCount}/{docs.length} ready
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-subtle overflow-hidden">
              <div
                className="h-full rounded-full bg-pine transition-all duration-300"
                style={{ width: `${Math.max(8, readinessPct)}%` }}
              />
            </div>
            {requestedCount > 0 && (
              <p className="text-[11px] text-brass font-medium">
                {requestedCount} item{requestedCount === 1 ? "" : "s"} requested by providers
              </p>
            )}
          </div>

          <button
            type="button"
            id="add-info-package-btn"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add Info / Upload Doc
          </button>
        </div>
      </section>

      {/* Add / Upload Information Package Form */}
      {showAddForm && (
        <form onSubmit={handleCreateDoc} className="arch-card rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">
              Add Project Information Package to Data Room
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-ink-muted hover:text-ink"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Information Package Category
              </label>
              <select
                value={docType}
                onChange={(e) => handleSelectDocType(e.target.value as DocumentType)}
                className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
              >
                {DOCUMENT_TYPE_CATALOG.map((item) => {
                  const countInCat = docs.filter(
                    (d) => d.docType === item.type && d.status !== "REQUESTED"
                  ).length;
                  return (
                    <option key={item.type} value={item.type}>
                      {item.label}
                      {countInCat > 0 ? ` (${countInCat} existing)` : ""}
                    </option>
                  );
                })}
              </select>
              {(() => {
                const existingCount = docs.filter(
                  (d) => d.docType === docType && d.status !== "REQUESTED"
                ).length;
                if (existingCount === 0) return null;
                return (
                  <p className="text-[11px] text-pine mt-1">
                    {existingCount} file{existingCount === 1 ? "" : "s"} already in this category —
                    new uploads will be added alongside existing files (or use{" "}
                    <strong>+ New Version</strong> on an existing card to supersede a specific file).
                  </p>
                );
              })()}
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Package Title {uploadFiles.length > 1 ? "(prefix for each file)" : ""}
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>

            <div className="sm:col-span-2 p-4 rounded-lg bg-canvas border border-hairline space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Upload Supporting File(s) — Multiple files supported (CSV, PDF, Excel, DOCX)
                  </label>
                  <p className="text-[11px] text-ink-muted">
                    Select one or multiple files to upload into this category at once. Each file
                    starts at <span className="font-mono font-semibold text-ink">v1</span> with
                    full version history as it is updated over time.
                  </p>
                </div>
                <a
                  href="/samples/sample-canadian-rent-roll.csv"
                  download
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-pine hover:underline"
                >
                  <Download className="w-3 h-3" />
                  Download Sample Rent Roll CSV
                </a>
              </div>

              <input
                type="file"
                multiple
                id="dataroom-file-input"
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.currentTarget.value = "";
                }}
                className="w-full text-xs text-ink-secondary file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-hairline file:text-xs file:font-medium file:bg-surface file:text-ink hover:file:bg-subtle"
              />

              {uploadFiles.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-ink-secondary">
                    <span className="font-medium text-ink">
                      {uploadFiles.length} file{uploadFiles.length === 1 ? "" : "s"} queued for{" "}
                      {DOCUMENT_TYPE_MAP[docType]?.shortLabel ?? docType}
                      {uploadFiles.length > 1
                        ? " — each will be added as its own v1 document entry"
                        : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => setUploadFiles([])}
                      className="text-ink-muted hover:text-ink underline"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {uploadFiles.map((f, idx) => (
                      <span
                        key={`${f.name}-${f.size}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface border border-hairline text-[11px] font-mono text-ink"
                      >
                        <FileText className="w-3 h-3 text-pine shrink-0" />
                        <span className="truncate max-w-[220px]">{f.name}</span>
                        <span className="text-ink-muted">
                          ({Math.max(1, Math.round(f.size / 1024))} KB)
                        </span>
                        <button
                          type="button"
                          onClick={() => removeSelectedFile(idx)}
                          className="text-ink-muted hover:text-[#a63a2b]"
                          aria-label={`Remove ${f.name}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {parsedBanner && (
                <div className="flex items-start gap-2 text-xs text-pine bg-pine-soft px-3 py-2 rounded-md border border-[#c3dad2]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{parsedBanner}</span>
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Key Information Summary{" "}
                {uploadFiles.length > 0
                  ? "(Optional when files are attached — visible to matched providers)"
                  : "(Directly visible to matched providers)"}
              </label>
              <textarea
                required={uploadFiles.length === 0}
                rows={3}
                value={summaryData}
                onChange={(e) => setSummaryData(e.target.value)}
                placeholder={DOCUMENT_TYPE_MAP[docType]?.placeholder}
                className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareWithInvited}
                  onChange={(e) => setShareWithInvited(e.target.checked)}
                  className="rounded border-hairline accent-pine"
                />
                Automatically share this package with matched & connected Canadian service providers
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                Auto-Route to Relevant Service Provider Disciplines
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SERVICE_CATEGORY_LIST.map((cat) => {
                  const active = selectedCategories.includes(cat.value);
                  return (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => toggleCategory(cat.value)}
                      className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                        active
                          ? "bg-pine text-white border-pine"
                          : "bg-canvas text-ink-secondary border-hairline"
                      }`}
                    >
                      {cat.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-hairline">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-2 text-xs text-ink-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingNew || (!summaryData.trim() && uploadFiles.length === 0)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {savingNew
                ? "Publishing..."
                : uploadFiles.length > 1
                  ? `Publish ${uploadFiles.length} Files to Vault`
                  : "Publish to Data Room"}
            </button>
          </div>
        </form>
      )}

      {/* Service Provider File Checklist & Role Filter */}
      <section className="arch-card rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-medium">
              Suggested Files by Service Provider
            </p>
            <h3 className="text-sm font-semibold text-ink">
              {disciplineView === "ALL"
                ? "Select a service provider role to see suggested files to share and what they can view"
                : `Suggested files to share with ${
                    SERVICE_CATEGORIES[disciplineView as ServiceCategory]?.shortLabel ??
                    disciplineView
                  }`}
            </h3>
          </div>

          <div className="w-full sm:w-72 shrink-0">
            <label
              htmlFor="dataroom-role-filter"
              className="block text-[11px] font-medium text-ink-muted mb-1"
            >
              Service Provider Role
            </label>
            <select
              id="dataroom-role-filter"
              value={disciplineView}
              onChange={(e) => setDisciplineView(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
            >
              <option value="ALL">All Files ({docs.length})</option>
              {roleReadinessSummary.length > 0 && (
                <optgroup label="Active Roles on This Project">
                  {roleReadinessSummary.map((item) => (
                    <option key={`proj-${item.category}`} value={item.category}>
                      {item.label} ({item.shared}/{item.total} suggested shared)
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="All Canadian CRE Service Providers (26)">
                {SERVICE_CATEGORY_LIST.filter(
                  (c) => !projectRoleCategories.includes(c.value)
                ).map((c) => {
                  const visibleCount = docs.filter((d) => isDocVisibleToRole(d, c.value)).length;
                  return (
                    <option key={c.value} value={c.value}>
                      {c.shortLabel} ({visibleCount} shared)
                    </option>
                  );
                })}
              </optgroup>
            </select>
          </div>
        </div>

        {/* All-Files Mode: Quick Readiness Overview per Project Provider */}
        {disciplineView === "ALL" && roleReadinessSummary.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 pt-1">
            {roleReadinessSummary.map((r) => {
              const complete = r.total > 0 && r.shared >= r.total;
              return (
                <button
                  key={r.category}
                  type="button"
                  onClick={() => setDisciplineView(r.category)}
                  className="text-left px-3 py-2.5 rounded-lg bg-canvas border border-hairline hover:border-pine transition-colors flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-medium text-ink truncate">{r.label}</span>
                  <span
                    className={`font-mono text-[11px] px-1.5 py-0.5 rounded shrink-0 ${
                      complete
                        ? "bg-pine-soft text-pine font-semibold"
                        : "bg-brass-soft text-brass font-medium"
                    }`}
                  >
                    {r.shared}/{r.total}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Specific Provider Role Mode: Two-Section Required Files Checklist */}
        {disciplineView !== "ALL" && selectedChecklist.length > 0 && (() => {
          const roleCat = disciplineView as ServiceCategory;
          const matchingReq = project.requirements.find((r) => r.category === roleCat);
          const providerChecklist = parseProviderRequestedChecklist(
            matchingReq?.providerRequestedChecklist
          );
          const neededSet = providerChecklist ? new Set(providerChecklist.neededDocTypes) : null;

          const activeChecklist = neededSet
            ? selectedChecklist.filter((i) => neededSet.has(i.meta.type))
            : selectedChecklist;

          const ownerItems = activeChecklist.filter(
            (i) => !isServiceProviderUploadDoc(i.meta.type)
          );
          const providerItems = activeChecklist.filter((i) =>
            isServiceProviderUploadDoc(i.meta.type)
          );
          const customOwnerItems = (providerChecklist?.customItems ?? []).filter(
            (c) => c.owner === "PROJECT_OWNER"
          );
          const customProviderItems = (providerChecklist?.customItems ?? []).filter(
            (c) => c.owner === "SERVICE_PROVIDER"
          );
          const notNeededLabels = (providerChecklist?.notNeededDocTypes ?? []).map(
            (dt) => DOCUMENT_TYPE_MAP[dt]?.shortLabel ?? dt
          );

          const ownerSharedCount =
            ownerItems.filter((i) => i.state === "SHARED").length +
            customOwnerItems.filter((ci) => {
              const linked =
                (ci.docId && docs.find((d) => d.id === ci.docId)) ||
                docs.find((d) => d.title.toLowerCase() === ci.title.toLowerCase());
              return linked && linked.status !== "REQUESTED";
            }).length;
          const totalOwnerCount = ownerItems.length + customOwnerItems.length;

          const providerSharedCount = providerItems.filter(
            (i) => i.state === "SHARED"
          ).length;

          const renderChecklistCard = (
            item: (typeof selectedChecklist)[number],
            isProviderFile: boolean
          ) => {
            const producerCat = isProviderFile
              ? SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES[item.meta.type]
              : undefined;
            const producerLabel = producerCat
              ? SERVICE_CATEGORIES[producerCat]?.shortLabel ?? producerCat
              : null;
            const catFileCount = docs.filter(
              (d) => d.docType === item.meta.type && d.status !== "REQUESTED"
            ).length;

            return (
              <div
                key={item.meta.type}
                className={`p-3 rounded-lg border flex items-start justify-between gap-3 ${
                  item.state === "SHARED"
                    ? "bg-pine-soft/45 border-[#c3dad2]"
                    : "bg-canvas border-hairline"
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.state === "SHARED" ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-pine shrink-0" />
                    ) : item.state === "RESTRICTED" ? (
                      <Lock className="w-3.5 h-3.5 text-brass shrink-0" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 text-brass shrink-0" />
                    )}
                    <p className="text-xs font-semibold text-ink truncate">
                      {item.meta.shortLabel}
                    </p>
                    {catFileCount > 1 && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-pine-soft text-pine font-semibold shrink-0">
                        {catFileCount} files
                      </span>
                    )}
                    {producerLabel && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-subtle text-ink-secondary shrink-0">
                        {producerLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-ink-muted leading-snug line-clamp-2">
                    {item.state === "SHARED" ? item.reasonHint : item.meta.description}
                  </p>
                </div>

                <div className="shrink-0 flex items-center gap-1.5">
                  {item.state === "SHARED" ? (
                    <>
                      <span className="inline-flex items-center px-2 py-1 rounded text-[10px] font-semibold bg-pine text-white">
                        {isProviderFile ? "Uploaded" : "Shared"}
                      </span>
                      <button
                        type="button"
                        onClick={() => openPrefilledAddForm(item.meta.type, roleCat)}
                        title={`Add another file to ${item.meta.shortLabel}`}
                        className="inline-flex items-center gap-0.5 px-2 py-1 rounded text-[10px] font-semibold bg-surface text-pine border border-[#c3dad2] hover:bg-pine-soft"
                      >
                        <Plus className="w-3 h-3" />
                        Add
                      </button>
                    </>
                  ) : item.state === "RESTRICTED" && item.docId ? (
                    <button
                      type="button"
                      disabled={busyId === item.docId}
                      onClick={() => quickShareDocWithRole(item.docId!, roleCat)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-brass-soft text-brass border border-[#e4d3b3] hover:bg-[#efe3cd]"
                    >
                      <Share2 className="w-3 h-3" />
                      Share
                    </button>
                  ) : item.state === "REQUESTED" && item.docId ? (
                    <button
                      type="button"
                      onClick={() => {
                        const existing = docs.find((d) => d.id === item.docId);
                        if (existing) startEditing(existing);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-surface text-pine border border-pine hover:bg-pine-soft"
                    >
                      <Edit3 className="w-3 h-3" />
                      Provide
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openPrefilledAddForm(item.meta.type, roleCat)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold ${
                        isProviderFile
                          ? "bg-surface text-ink border border-hairline hover:border-pine hover:text-pine"
                          : "bg-pine text-white hover:bg-pine-hover"
                      }`}
                    >
                      <Plus className="w-3 h-3" />
                      Upload
                    </button>
                  )}
                </div>
              </div>
            );
          };

          return (
            <div className="space-y-4 pt-2 border-t border-hairline">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-ink-secondary">
                    Required files for{" "}
                    <strong className="text-ink">
                      {SERVICE_CATEGORIES[roleCat]?.shortLabel}
                    </strong>{" "}
                    — separated by who uploads them
                  </span>
                  {providerChecklist ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-pine-soft text-pine">
                      <CheckCircle2 className="w-3 h-3" />
                      Confirmed List Sent by {providerChecklist.sentByFirm}
                    </span>
                  ) : (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-subtle text-ink-muted">
                      Suggested · provider can mark Needed / Not Needed
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setDisciplineView("ALL")}
                  className="text-[11px] font-medium text-ink-muted hover:text-ink underline"
                >
                  Show all files
                </button>
              </div>

              {providerChecklist?.note && (
                <div className="p-2.5 rounded-lg bg-pine-soft/45 border border-[#c3dad2] text-xs text-ink">
                  <strong className="text-pine">Note from {providerChecklist.sentByFirm}:</strong>{" "}
                  {providerChecklist.note}
                </div>
              )}

              {/* Section 1: Project Owner Files to Upload */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-mono uppercase tracking-wider font-semibold text-brass">
                    1. Project Owner Files to Upload
                  </p>
                  <span className="text-[11px] font-mono text-ink-muted">
                    {ownerSharedCount}/{totalOwnerCount} shared
                  </span>
                </div>
                {totalOwnerCount === 0 ? (
                  <p className="text-xs text-ink-muted italic">
                    No owner-uploaded files required for this role.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {ownerItems.map((item) => renderChecklistCard(item, false))}
                    {customOwnerItems.map((ci) => {
                      const linked =
                        (ci.docId && docs.find((d) => d.id === ci.docId)) ||
                        docs.find((d) => d.title.toLowerCase() === ci.title.toLowerCase());
                      const isDone = Boolean(linked && linked.status !== "REQUESTED");
                      return (
                        <div
                          key={ci.id}
                          className={`p-3 rounded-lg border flex items-start justify-between gap-3 ${
                            isDone
                              ? "bg-pine-soft/45 border-[#c3dad2]"
                              : "bg-brass-soft/40 border-[#e4d3b3]"
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isDone ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-pine shrink-0" />
                              ) : (
                                <Upload className="w-3.5 h-3.5 text-brass shrink-0" />
                              )}
                              <p className="text-xs font-semibold text-ink truncate">
                                {ci.title}
                              </p>
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface text-brass border border-[#e4d3b3]">
                                Custom Request
                              </span>
                            </div>
                            <p className="text-[11px] text-ink-muted leading-snug line-clamp-2">
                              {ci.notes || `Requested directly by ${providerChecklist?.sentByFirm}`}
                            </p>
                          </div>
                          <div className="shrink-0">
                            {isDone ? (
                              <span className="inline-flex items-center px-2 py-1 rounded text-[10px] font-semibold bg-pine text-white">
                                Shared
                              </span>
                            ) : linked ? (
                              <button
                                type="button"
                                onClick={() => startEditing(linked)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-surface text-pine border border-pine hover:bg-pine-soft"
                              >
                                <Edit3 className="w-3 h-3" />
                                Provide
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openPrefilledAddForm("OWNER_SPONSOR_INFO", roleCat)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-pine text-white hover:bg-pine-hover"
                              >
                                <Plus className="w-3 h-3" />
                                Upload
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Section 2: Service Provider Files to Upload */}
              <div className="space-y-2 pt-2 border-t border-hairline/70">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-mono uppercase tracking-wider font-semibold text-pine">
                    2. Service Provider Files to Upload
                  </p>
                  <span className="text-[11px] font-mono text-ink-muted">
                    {providerSharedCount}/{providerItems.length + customProviderItems.length} uploaded
                  </span>
                </div>
                {providerItems.length === 0 && customProviderItems.length === 0 ? (
                  <p className="text-xs text-ink-muted italic">
                    This role does not wait on third-party consultant report uploads; its own
                    deliverables appear here once posted.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {providerItems.map((item) => renderChecklistCard(item, true))}
                    {customProviderItems.map((ci) => (
                      <div
                        key={ci.id}
                        className="p-3 rounded-lg border bg-canvas border-hairline flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-semibold text-ink truncate">{ci.title}</p>
                          <p className="text-[11px] text-ink-muted">
                            {ci.notes || "Service provider deliverable"}
                          </p>
                        </div>
                        <span className="text-[10px] font-mono px-2 py-1 rounded bg-subtle text-ink-secondary shrink-0">
                          Provider Upload
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {notNeededLabels.length > 0 && (
                <p className="text-[11px] text-ink-muted pt-1 border-t border-hairline/60">
                  <span className="font-mono uppercase text-[10px]">
                    Marked Not Needed by {providerChecklist?.sentByFirm}:
                  </span>{" "}
                  {notNeededLabels.join(", ")}
                </p>
              )}
            </div>
          );
        })()}
      </section>

      {/* External Share & Document Request Packages for Off-Platform Lenders & Consultants */}
      <ExternalSharePackagesPanel
        project={project}
        onRefresh={onRefresh}
        prefill={externalPackagePrefill}
        onConsumePrefill={onConsumeExternalPrefill}
      />

      {/* Reusable Financing Sponsors & Guarantors Panel */}
      {(() => {
        const attached = project.projectGuarantors ?? [];
        const attachedIds = new Set(attached.map((a) => a.guarantorId));
        const unattachedProfiles = savedGuarantors.filter((g) => !attachedIds.has(g.id));
        const combinedPnw = attached.reduce((s, a) => s + (a.guarantor.netWorth || 0), 0);
        const combinedLiq = attached.reduce((s, a) => s + (a.guarantor.liquidAssets || 0), 0);

        return (
          <section className="arch-card rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-medium flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5" />
                  Lender Financing Package · Reusable Sponsor &amp; Guarantor Profiles
                </p>
                <h3 className="text-base font-semibold text-ink mt-0.5">
                  {attached.length > 0
                    ? `${attached.length} Guarantor${attached.length === 1 ? "" : "s"} Attached · Combined Net Worth ${formatCurrency(
                        combinedPnw,
                        "CAD",
                        true
                      )} · Liquid ${formatCurrency(combinedLiq, "CAD", true)}`
                    : "Attach saved individual guarantor profiles to reuse across financing applications"}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowAttachGuarantor((v) => !v);
                    if (unattachedProfiles[0] && !selectedGuarantorId) {
                      setSelectedGuarantorId(unattachedProfiles[0].id);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showAttachGuarantor ? "Close" : "Attach Saved Profile"}
                </button>
                <Link
                  href="/guarantors"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-pine"
                >
                  Manage Profiles
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {showAttachGuarantor && (
              <div className="p-3.5 rounded-lg bg-canvas border border-pine/40 space-y-2.5">
                {unattachedProfiles.length === 0 ? (
                  <p className="text-xs text-ink-muted">
                    All saved individual profiles are already attached here.{" "}
                    <Link href="/guarantors" className="text-pine font-semibold hover:underline">
                      Create a new profile →
                    </Link>
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <select
                      value={selectedGuarantorId}
                      onChange={(e) => setSelectedGuarantorId(e.target.value)}
                      className="sm:col-span-5 px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                    >
                      <option value="">Select individual guarantor...</option>
                      {unattachedProfiles.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.fullName} ({g.organizationName} · PNW{" "}
                          {formatCurrency(g.netWorth, "CAD", true)})
                        </option>
                      ))}
                    </select>
                    <select
                      value={guaranteeType}
                      onChange={(e) => setGuaranteeType(e.target.value)}
                      className="sm:col-span-4 px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                    >
                      <option value="FULL_RECOURSE">Full Recourse (100%)</option>
                      <option value="LIMITED_RECOURSE">Limited Recourse</option>
                      <option value="NON_RECOURSE_CARVEOUT">Non-Recourse Carve-Out</option>
                      <option value="COMPLETION_GUARANTEE">Completion Guarantee</option>
                      <option value="SPONSOR_ONLY">Sponsor Track Record Only</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={guaranteePct}
                      onChange={(e) => setGuaranteePct(e.target.value)}
                      placeholder="%"
                      className="sm:col-span-1 px-2 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                    />
                    <button
                      type="button"
                      disabled={!selectedGuarantorId || attachingGuarantor}
                      onClick={handleAttachGuarantor}
                      className="sm:col-span-2 px-3 py-1.5 rounded text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
                    >
                      {attachingGuarantor ? "Syncing..." : "Attach & Sync"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {attached.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {attached.map((link) => {
                  const g = link.guarantor;
                  return (
                    <div
                      key={link.id}
                      className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-ink">{g.fullName}</span>
                            {g.idKycVerified && (
                              <ShieldCheck className="w-3.5 h-3.5 text-pine shrink-0" />
                            )}
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-pine-soft text-pine">
                              {link.guaranteeType.replaceAll("_", " ")}
                              {link.guaranteePct ? ` · ${link.guaranteePct}%` : ""}
                            </span>
                          </div>
                          <p className="text-xs text-ink-secondary truncate">
                            {g.title ? `${g.title} · ` : ""}
                            {g.organizationName} ({g.city}, {g.province})
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === `guar-${g.id}`}
                          onClick={() => handleDetachGuarantor(g.id)}
                          className="p-1 text-ink-muted hover:text-[#a63a2b]"
                          title="Detach from this project"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-ink">
                        <span>PNW: {formatCurrency(g.netWorth, "CAD", true)}</span>
                        <span className="text-pine">
                          Liquid: {formatCurrency(g.liquidAssets, "CAD", true)}
                        </span>
                        <span className="text-ink-muted">{g.creditScoreBand}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {g.pfsFileName && (
                          <span className="px-2 py-0.5 rounded bg-surface border border-hairline text-ink-secondary">
                            PFS ✓ ({g.pfsFileName})
                          </span>
                        )}
                        {g.noaFileName && (
                          <span className="px-2 py-0.5 rounded bg-surface border border-hairline text-ink-secondary">
                            CRA NOA ✓
                          </span>
                        )}
                        {g.sreoFileName && (
                          <span className="px-2 py-0.5 rounded bg-surface border border-hairline text-ink-secondary">
                            SREO ✓
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })()}

      {/* Portfolio Leases & Operating Bills Ledger (Owner & Property Manager) */}
      {(leases.length > 0 || bills.length > 0) && (
        <section className="arch-card rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-brass font-medium flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5" />
                Property Operations · Leases & Operating Bills
              </p>
              <h3 className="text-base font-semibold text-ink mt-0.5">
                {leases.length} Active Lease{leases.length === 1 ? "" : "s"} · {bills.length} Operating Bill{bills.length === 1 ? "" : "s"}
              </h3>
            </div>
            <Link
              href="/provider"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine hover:underline"
            >
              <Building2 className="w-3.5 h-3.5" />
              Managed by Property Manager in Provider Portal
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {portfolioRecords.slice(0, 6).map((rec) => (
              <div
                key={rec.id}
                className="p-3.5 rounded-lg bg-canvas border border-hairline flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded font-medium ${
                          rec.recordType === "LEASE"
                            ? "bg-pine-soft text-pine"
                            : "bg-brass-soft text-brass"
                        }`}
                      >
                        {rec.recordType === "LEASE" ? "Lease" : "Operating Bill"}
                      </span>
                      <span className="text-[10px] text-ink-muted">
                        by {rec.uploadedBy}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-ink mt-1 truncate">{rec.title}</p>
                    <p className="text-xs text-ink-secondary">{rec.counterparty}</p>
                  </div>
                  <div className="text-right shrink-0">
                    {rec.amountAnnual && (
                      <p className="text-sm font-mono font-semibold text-ink">
                        {formatCurrency(rec.amountAnnual, "CAD", true)}/yr
                      </p>
                    )}
                    {rec.amountMonthly && (
                      <p className="text-[11px] font-mono text-ink-muted">
                        {formatCurrency(rec.amountMonthly, "CAD", false)}/mo
                      </p>
                    )}
                  </div>
                </div>
                {rec.notes && (
                  <p className="text-[11px] text-ink-muted line-clamp-1">{rec.notes}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Documents List Grouped by Project Owner vs Service Provider */}
      <div className="space-y-6">
        {filteredDocs.length === 0 ? (
          <div className="arch-card rounded-xl p-8 text-center text-sm text-ink-secondary">
            No files visible to this discipline under current Owner file permissions.
          </div>
        ) : (() => {
          const isProviderDoc = (doc: SerializedProjectDocument) =>
            doc.uploadedByRole === "SERVICE_PROVIDER" ||
            Boolean(doc.sourceCategory) ||
            isServiceProviderUploadDoc(doc.docType);

          const ownerDocs = filteredDocs.filter((d) => !isProviderDoc(d));
          const providerDocs = filteredDocs.filter((d) => isProviderDoc(d));

          const renderDocumentCard = (doc: SerializedProjectDocument) => {
            const cats = parseJsonArray(doc.relevantCategories);
            const autoCats = parseJsonArray(doc.autoRoutedTo);
            const isEditing = editingId === doc.id;
            const isVersioning = versioningDocId === doc.id;
            const isHistoryOpen = expandedHistoryDocId === doc.id;
            const typeMeta = DOCUMENT_TYPE_MAP[doc.docType as DocumentType];
            const currentVersion = doc.versionNumber ?? 1;
            const versionList =
              doc.versions && doc.versions.length > 0
                ? doc.versions
                : [
                    {
                      id: `current-${doc.id}`,
                      documentId: doc.id,
                      versionNumber: currentVersion,
                      fileName: doc.fileName,
                      fileUrl: doc.fileUrl,
                      summaryData: doc.summaryData,
                      changeNote: doc.latestChangeNote || "Initial version",
                      uploadedBy: doc.uploadedBy,
                      uploadedByRole: doc.uploadedByRole,
                      createdAt: doc.updatedAt,
                    },
                  ];
            const historyCount = versionList.length;

            return (
              <article key={doc.id} className="arch-card rounded-xl p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={doc.status} />
                      <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-subtle text-ink-secondary">
                        {typeMeta?.shortLabel ?? doc.docType}
                      </span>
                      <span
                        title={`Current version v${currentVersion} (${historyCount} ${
                          historyCount === 1 ? "version" : "versions"
                        } stored)`}
                        className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-pine-soft text-pine border border-[#c3dad2]"
                      >
                        v{currentVersion}
                      </span>
                      {doc.uploadedByRole === "PROPERTY_MANAGER" && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-brass-soft text-brass">
                          PM Upload
                        </span>
                      )}
                      {(doc.uploadedByRole === "SERVICE_PROVIDER" || doc.sourceCategory) && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-pine-soft/75 text-pine">
                          From{" "}
                          {doc.sourceCategory
                            ? SERVICE_CATEGORIES[doc.sourceCategory as ServiceCategory]?.shortLabel ??
                              doc.sourceCategory
                            : doc.uploadedBy || "Service Provider"}
                        </span>
                      )}
                      {autoCats.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-pine-soft text-pine">
                          <Share2 className="w-3 h-3" />
                          Auto-routed → {formatCategoryNames(autoCats)}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-ink">{doc.title}</h3>
                    {doc.latestChangeNote && (
                      <p className="text-[11px] text-ink-muted">
                        <span className="font-mono font-medium text-pine">v{currentVersion}:</span>{" "}
                        {doc.latestChangeNote}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openNewVersionForm(doc)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                        isVersioning
                          ? "bg-pine text-white border-pine"
                          : "bg-pine-soft/70 text-pine border-[#c3dad2] hover:bg-pine-soft"
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      + New Version
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHistoryDocId(isHistoryOpen ? null : doc.id)
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                        isHistoryOpen
                          ? "bg-ink text-white border-ink"
                          : "bg-surface text-ink-secondary border-hairline hover:border-pine hover:text-pine"
                      }`}
                    >
                      <History className="w-3.5 h-3.5" />
                      History ({historyCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingId(null) : startEditing(doc))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-subtle text-ink hover:bg-muted"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {doc.status === "REQUESTED" ? "Provide Info" : "Edit"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === doc.id}
                      onClick={() => deleteDoc(doc.id)}
                      className="p-1.5 text-ink-muted hover:text-[#a63a2b]"
                      title="Delete package"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline New Version Uploader (v2, v3, ...) */}
                {isVersioning && (
                  <div className="p-4 rounded-lg bg-canvas border border-pine/45 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-ink">
                          Publish Version{" "}
                          <span className="font-mono text-pine">v{currentVersion + 1}</span>
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          Previous version (v{currentVersion}) stays archived in Version History and
                          can be downloaded or restored anytime.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setVersioningDocId(null)}
                        className="text-xs text-ink-muted hover:text-ink"
                      >
                        Close
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                          Revised File (PDF, Excel, CSV, DOCX)
                        </label>
                        <input
                          type="file"
                          onChange={(e) => setNewVersionFile(e.target.files?.[0] ?? null)}
                          className="w-full text-xs text-ink-secondary file:mr-2.5 file:py-1 file:px-2.5 file:rounded file:border file:border-hairline file:text-xs file:font-medium file:bg-surface file:text-ink hover:file:bg-subtle"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                          Version Change Note
                        </label>
                        <input
                          value={newVersionNote}
                          onChange={(e) => setNewVersionNote(e.target.value)}
                          placeholder="e.g., Updated Q2 Rent Roll with 3 renewed leases"
                          className="w-full px-2.5 py-1.5 text-xs rounded-md border border-hairline bg-surface text-ink"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                        Updated Summary (optional — defaults to current summary)
                      </label>
                      <textarea
                        rows={2}
                        value={newVersionSummary}
                        onChange={(e) => setNewVersionSummary(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs rounded-md border border-hairline bg-surface text-ink"
                      />
                    </div>

                    {versionError && (
                      <p className="text-xs text-[#a63a2b] font-medium">{versionError}</p>
                    )}

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setVersioningDocId(null)}
                        className="px-3 py-1.5 text-xs text-ink-secondary"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={uploadingVersion}
                        onClick={() => handleUploadNewVersion(doc)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingVersion ? "Publishing..." : `Publish v${currentVersion + 1}`}
                      </button>
                    </div>
                  </div>
                )}

                {/* Expandable Chronological Version History Drawer */}
                {isHistoryOpen && (
                  <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-mono uppercase tracking-wider font-semibold text-ink flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-pine" />
                        Version History ({historyCount}{" "}
                        {historyCount === 1 ? "revision" : "revisions"})
                      </p>
                      <button
                        type="button"
                        onClick={() => openNewVersionForm(doc)}
                        className="text-[11px] font-semibold text-pine hover:underline"
                      >
                        + Upload v{currentVersion + 1}
                      </button>
                    </div>

                    <div className="divide-y divide-hairline/70">
                      {versionList.map((ver) => {
                        const isLatest = ver.versionNumber === currentVersion;
                        const isSynthetic = ver.id.startsWith("current-");
                        return (
                          <div
                            key={ver.id}
                            className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                                    isLatest
                                      ? "bg-pine text-white"
                                      : "bg-subtle text-ink-secondary"
                                  }`}
                                >
                                  v{ver.versionNumber}
                                </span>
                                {isLatest && (
                                  <span className="text-[10px] font-mono uppercase text-pine font-semibold">
                                    Current
                                  </span>
                                )}
                                <span className="text-xs font-medium text-ink truncate">
                                  {ver.changeNote || "Initial version"}
                                </span>
                              </div>
                              <p className="text-[11px] text-ink-muted">
                                {ver.uploadedBy || "Project Owner"} · {formatDate(ver.createdAt)}
                                {ver.fileName ? ` · ${ver.fileName}` : ""}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {ver.fileName && ver.fileUrl && (
                                <a
                                  href={ver.fileUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface border border-hairline text-[11px] font-mono text-pine hover:border-pine"
                                >
                                  <Download className="w-3 h-3" />
                                  Download
                                </a>
                              )}
                              {!isLatest && !isSynthetic && (
                                <button
                                  type="button"
                                  disabled={restoringVersionId === ver.id}
                                  onClick={() => handleRestoreVersion(doc.id, ver.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface border border-hairline text-[11px] font-medium text-ink hover:border-pine hover:text-pine disabled:opacity-50"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  {restoringVersionId === ver.id
                                    ? "Restoring..."
                                    : "Restore as Latest"}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {isEditing ? (
                  <div className="p-4 rounded-lg bg-canvas border border-hairline space-y-3">
                    <textarea
                      rows={3}
                      value={editSummary}
                      onChange={(e) => setEditSummary(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                          Package Status
                        </label>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-md border border-hairline bg-surface text-ink"
                        >
                          <option value="REQUESTED">Requested (Pending)</option>
                          <option value="PROVIDED">Provided</option>
                          <option value="VERIFIED">Verified & Ready</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                          Upload Revised File (auto-saves as v{currentVersion + 1})
                        </label>
                        <input
                          type="file"
                          onChange={(e) => setEditFile(e.target.files?.[0] ?? null)}
                          className="w-full text-xs text-ink-secondary"
                        />
                        <p className="text-[10px] text-ink-muted mt-1">
                          Current file stays preserved in Version History.
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 text-xs text-ink-secondary"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => handleSaveEdit(doc.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {savingEdit ? "Saving..." : "Save & Share"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-ink-secondary leading-relaxed">{doc.summaryData}</p>
                )}

                {/* Per-File Viewing & Sharing Permissions Strip */}
                <div className="p-3 rounded-lg bg-canvas border border-hairline flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink">
                      <Lock className="w-3 h-3 text-pine" />
                      Viewing Permission:
                    </span>
                    <select
                      aria-label={`File access permission for ${doc.title}`}
                      disabled={busyId === doc.id}
                      value={doc.accessScope || "DISCIPLINE_SCOPED"}
                      onChange={(e) =>
                        updateDocPermission(doc.id, { accessScope: e.target.value })
                      }
                      className="px-2.5 py-1 text-xs font-medium rounded border border-hairline bg-surface text-ink"
                    >
                      {FILE_ACCESS_SCOPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={busyId === doc.id}
                      onClick={() =>
                        updateDocPermission(doc.id, { allowDownload: !doc.allowDownload })
                      }
                      className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                        doc.allowDownload
                          ? "bg-surface border-hairline text-ink hover:border-pine"
                          : "bg-brass-soft border-[#e4d3b3] text-brass"
                      }`}
                    >
                      {doc.allowDownload ? "Downloads: Allowed" : "View-Only (No Download)"}
                    </button>

                    <button
                      type="button"
                      disabled={busyId === doc.id}
                      onClick={() =>
                        updateDocPermission(doc.id, {
                          allowInterPartyForward: !doc.allowInterPartyForward,
                        })
                      }
                      className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                        doc.allowInterPartyForward
                          ? "bg-surface border-hairline text-ink hover:border-pine"
                          : "bg-subtle border-hairline text-ink-muted"
                      }`}
                    >
                      {doc.allowInterPartyForward ? "Sharing: Allowed" : "No Forwarding"}
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                    {doc.accessScope === "OWNER_ONLY" ? (
                      <span className="inline-flex items-center gap-1 text-ink-muted">
                        <EyeOff className="w-3.5 h-3.5" />
                        Private to Owner
                      </span>
                    ) : doc.accessScope === "OWNER_AND_PM" ? (
                      <span className="inline-flex items-center gap-1 text-brass font-medium">
                        <Eye className="w-3.5 h-3.5" />
                        Owner & Property Manager
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-pine font-medium">
                        <Eye className="w-3.5 h-3.5" />
                        {doc.accessScope === "ALL_PARTIES"
                          ? "All Connected Parties"
                          : `${cats.length} Disciplines`}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 pt-2 border-t border-hairline/70 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 flex-1">
                    {doc.accessScope === "OWNER_ONLY" ? (
                      <span className="text-[11px] text-ink-muted italic">
                        Hidden from all service providers (Owner Only).
                      </span>
                    ) : doc.accessScope === "OWNER_AND_PM" ? (
                      <span className="text-[11px] text-brass italic">
                        Shared only with Owner &amp; Property Manager.
                      </span>
                    ) : doc.accessScope === "ALL_PARTIES" ? (
                      <span className="text-[11px] text-pine font-medium">
                        Visible to all connected service providers on this project.
                      </span>
                    ) : (() => {
                      const catSet = new Set(cats);
                      const candidateRoles = Array.from(
                        new Set<ServiceCategory>([
                          ...projectRoleCategories,
                          ...(cats.filter((c): c is ServiceCategory =>
                            Boolean(SERVICE_CATEGORIES[c as ServiceCategory])
                          )),
                        ])
                      );
                      const extraRoles = SERVICE_CATEGORY_LIST.filter(
                        (c) => !candidateRoles.includes(c.value)
                      );

                      return (
                        <>
                          <span className="text-[11px] text-ink-muted mr-1">
                            Visible to (click to toggle):
                          </span>
                          {candidateRoles.map((role) => {
                            const allowed = catSet.has(role);
                            const label = SERVICE_CATEGORIES[role]?.shortLabel ?? role;
                            return (
                              <button
                                key={role}
                                type="button"
                                disabled={busyId === doc.id}
                                onClick={() => toggleDocPartyAccess(doc, role)}
                                title={
                                  allowed
                                    ? `Click to hide "${doc.title}" from ${label}`
                                    : `Click to allow ${label} to view "${doc.title}"`
                                }
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                                  allowed
                                    ? "bg-pine-soft text-pine border-[#c3dad2] hover:bg-[#d8ebe4]"
                                    : "bg-canvas text-ink-muted border-dashed border-hairline hover:border-pine hover:text-pine"
                                }`}
                              >
                                {allowed ? (
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                ) : (
                                  <Plus className="w-3 h-3 shrink-0" />
                                )}
                                {label}
                              </button>
                            );
                          })}
                          {extraRoles.length > 0 && (
                            <select
                              aria-label={`Grant another party access to ${doc.title}`}
                              disabled={busyId === doc.id}
                              value=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  toggleDocPartyAccess(doc, e.target.value);
                                }
                              }}
                              className="px-2 py-0.5 text-[11px] rounded border border-hairline bg-surface text-ink-secondary hover:border-pine"
                            >
                              <option value="">+ Grant other party...</option>
                              {extraRoles.map((c) => (
                                <option key={c.value} value={c.value}>
                                  {c.shortLabel}
                                </option>
                              ))}
                            </select>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-ink-muted shrink-0">
                    {doc.fileName &&
                      (doc.fileUrl ? (
                        <a
                          href={doc.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-pine-soft text-pine font-mono hover:underline"
                        >
                          <Download className="w-3 h-3" />
                          {doc.fileName}
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-canvas border border-hairline font-mono text-ink-secondary">
                          <FileText className="w-3 h-3 text-pine" />
                          {doc.fileName}
                        </span>
                      ))}
                    <span>
                      {doc.uploadedBy ? `${doc.uploadedBy} · ` : ""}
                      {formatDate(doc.updatedAt)}
                    </span>
                  </div>
                </div>
              </article>
            );
          };

          return (
            <>
              {/* Section 1: Project Owner Uploads */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-hairline">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider font-semibold text-brass">
                      1. Project Owner Files
                    </p>
                    <p className="text-xs text-ink-muted">
                      Owner &amp; property manager financials, corporate docs, leases, budgets, and site records
                    </p>
                  </div>
                  <span className="text-xs font-mono text-ink-secondary px-2 py-0.5 rounded bg-subtle">
                    {ownerDocs.length} {ownerDocs.length === 1 ? "file" : "files"}
                  </span>
                </div>
                {ownerDocs.length === 0 ? (
                  <div className="arch-card rounded-xl p-5 text-xs text-ink-muted">
                    No Project Owner files in this view yet.
                  </div>
                ) : (
                  ownerDocs.map(renderDocumentCard)
                )}
              </div>

              {/* Section 2: Service Provider Uploads & Deliverables */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-hairline">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider font-semibold text-pine">
                      2. Service Provider Files &amp; Deliverables
                    </p>
                    <p className="text-xs text-ink-muted">
                      Specialist reports uploaded by consultants (appraisals, environmental, QS costing, zoning notes)
                    </p>
                  </div>
                  <span className="text-xs font-mono text-ink-secondary px-2 py-0.5 rounded bg-subtle">
                    {providerDocs.length} {providerDocs.length === 1 ? "file" : "files"}
                  </span>
                </div>
                {providerDocs.length === 0 ? (
                  <div className="arch-card rounded-xl p-5 text-xs text-ink-muted">
                    No Service Provider reports uploaded in this view yet.
                  </div>
                ) : (
                  providerDocs.map(renderDocumentCard)
                )}
              </div>
            </>
          );
        })()}
      </div>
    </div>
  );
}
