"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  FolderLock,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import {
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LIST,
  formatDate,
  parseJsonArray,
  type ServiceCategory,
} from "@/lib/constants";
import {
  DOCUMENT_TYPE_CATALOG,
  DOCUMENT_TYPE_MAP,
  type DocumentType,
} from "@/lib/information-exchange";
import { parseProjectDocumentText } from "@/lib/document-parser";
import { CategoryTag, StatusBadge } from "@/components/ui";
import type { SerializedProject, SerializedProjectDocument } from "./types";

interface DataRoomTabProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
}

const PREVIEW_DISCIPLINES: { value: string; label: string }[] = [
  { value: "ALL", label: "All Packages" },
  { value: "LENDER", label: "Lender View" },
  { value: "LEGAL_COUNSEL", label: "Legal Counsel View" },
  { value: "APPRAISER", label: "Appraiser View" },
  { value: "ARCHITECT", label: "Architect View" },
  { value: "PLANNER", label: "Planner View" },
  { value: "ENVIRONMENTAL", label: "Environmental View" },
  { value: "ENGINEERING_PCA", label: "PCA / Engineer View" },
  { value: "INSURANCE", label: "Insurance View" },
];

export function DataRoomTab({ project, onRefresh }: DataRoomTabProps) {
  const [disciplineView, setDisciplineView] = useState<string>("ALL");
  const [showAddForm, setShowAddForm] = useState(false);

  // New document form state
  const [docType, setDocType] = useState<DocumentType>("RENT_ROLL_T12");
  const [title, setTitle] = useState(DOCUMENT_TYPE_MAP.RENT_ROLL_T12.label);
  const [summaryData, setSummaryData] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    DOCUMENT_TYPE_MAP.RENT_ROLL_T12.relevantCategories
  );
  const [shareWithInvited, setShareWithInvited] = useState(true);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [syncToProjectStats, setSyncToProjectStats] = useState(true);
  const [syncGfa, setSyncGfa] = useState<string>(String(project.squareFeet || ""));
  const [syncUnits, setSyncUnits] = useState<string>(project.units ? String(project.units) : "");
  const [syncNoi, setSyncNoi] = useState<string>(project.inPlaceNoi ? String(project.inPlaceNoi) : "");
  const [syncOccupancy, setSyncOccupancy] = useState<string>(
    project.occupancyPct !== null && project.occupancyPct !== undefined
      ? String(project.occupancyPct)
      : ""
  );
  const [syncWalt, setSyncWalt] = useState<string>(
    project.waltYears !== null && project.waltYears !== undefined ? String(project.waltYears) : ""
  );
  const [parsedBanner, setParsedBanner] = useState<string | null>(null);
  const [savingNew, setSavingNew] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSummary, setEditSummary] = useState("");
  const [editStatus, setEditStatus] = useState("PROVIDED");
  const [editFile, setEditFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const docs = project.documents ?? [];
  const filteredDocs =
    disciplineView === "ALL"
      ? docs
      : docs.filter((d) => parseJsonArray(d.relevantCategories).includes(disciplineView));

  const readyCount = docs.filter(
    (d) => (d.status === "PROVIDED" || d.status === "VERIFIED") && d.shareWithInvited
  ).length;
  const requestedCount = docs.filter((d) => d.status === "REQUESTED").length;
  const readinessPct = docs.length > 0 ? Math.round((readyCount / docs.length) * 100) : 0;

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

  async function handleFileSelected(file: File | null) {
    setUploadFile(file);
    setParsedBanner(null);
    if (!file) return;

    if (/\.(csv|tsv|txt|json)$/i.test(file.name)) {
      const text = await file.text();
      const extracted = parseProjectDocumentText(file.name, text);
      if (extracted.squareFeet) setSyncGfa(String(extracted.squareFeet));
      if (extracted.units) setSyncUnits(String(extracted.units));
      if (extracted.inPlaceNoi) setSyncNoi(String(extracted.inPlaceNoi));
      if (extracted.occupancyPct !== undefined) setSyncOccupancy(String(extracted.occupancyPct));
      if (extracted.waltYears !== undefined) setSyncWalt(String(extracted.waltYears));
      if (extracted.generatedSummary) {
        setSummaryData(extracted.generatedSummary);
        setParsedBanner(
          `Auto-extracted verified figures from ${file.name}. Review below and publish to sync accurate statistics across all matched service providers.`
        );
      }
    }
  }

  async function handleCreateDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!summaryData.trim()) return;
    setSavingNew(true);
    try {
      const fd = new FormData();
      fd.append("docType", docType);
      fd.append("title", title.trim() || DOCUMENT_TYPE_MAP[docType].label);
      fd.append("status", uploadFile ? "VERIFIED" : "PROVIDED");
      fd.append("summaryData", summaryData.trim());
      fd.append("relevantCategories", JSON.stringify(selectedCategories));
      fd.append("shareWithInvited", String(shareWithInvited));
      fd.append("uploadedBy", project.sponsorContact);
      if (uploadFile) {
        fd.append("file", uploadFile);
      }
      if (syncToProjectStats) {
        const statsPayload: Record<string, number> = {};
        if (syncGfa && Number(syncGfa) > 0) statsPayload.squareFeet = Number(syncGfa);
        if (syncUnits && Number(syncUnits) > 0) statsPayload.units = Number(syncUnits);
        if (syncNoi && Number(syncNoi) > 0) statsPayload.inPlaceNoi = Number(syncNoi);
        if (syncOccupancy !== "" && Number(syncOccupancy) >= 0) {
          statsPayload.occupancyPct = Number(syncOccupancy);
        }
        if (syncWalt !== "" && Number(syncWalt) >= 0) {
          statsPayload.waltYears = Number(syncWalt);
        }
        if (Object.keys(statsPayload).length > 0) {
          fd.append("syncStats", JSON.stringify(statsPayload));
        }
      }

      const res = await fetch(`/api/projects/${project.id}/documents`, {
        method: "POST",
        body: fd,
      });
      if (res.ok) {
        setShowAddForm(false);
        setSummaryData("");
        setUploadFile(null);
        setParsedBanner(null);
        await onRefresh();
      }
    } finally {
      setSavingNew(false);
    }
  }

  function startEditing(doc: SerializedProjectDocument) {
    setEditingId(doc.id);
    setEditSummary(doc.summaryData);
    setEditStatus(doc.status === "REQUESTED" ? "PROVIDED" : doc.status);
    setEditFile(null);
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

  async function toggleShare(doc: SerializedProjectDocument) {
    setBusyId(doc.id);
    try {
      await fetch(`/api/documents/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareWithInvited: !doc.shareWithInvited }),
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
                Information Package Type
              </label>
              <select
                value={docType}
                onChange={(e) => handleSelectDocType(e.target.value as DocumentType)}
                className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
              >
                {DOCUMENT_TYPE_CATALOG.map((item) => (
                  <option key={item.type} value={item.type}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Package Title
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
                    Upload Supporting File (CSV Rent Roll, JSON/TXT Spec, PDF, Excel)
                  </label>
                  <p className="text-[11px] text-ink-muted">
                    Uploading a CSV/TXT/JSON rent roll or spec sheet automatically extracts accurate project statistics below.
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
                id="dataroom-file-input"
                onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
                className="w-full text-xs text-ink-secondary file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-hairline file:text-xs file:font-medium file:bg-surface file:text-ink hover:file:bg-subtle"
              />

              {parsedBanner && (
                <div className="flex items-start gap-2 text-xs text-pine bg-pine-soft px-3 py-2 rounded-md border border-[#c3dad2]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{parsedBanner}</span>
                </div>
              )}

              <div className="pt-2 border-t border-hairline space-y-2.5">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncToProjectStats}
                    onChange={(e) => setSyncToProjectStats(e.target.checked)}
                    className="rounded border-hairline accent-pine"
                  />
                  Sync verified statistics from this document directly to Project Profile
                </label>

                {syncToProjectStats && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    <div>
                      <label className="block text-[10px] text-ink-muted mb-1">Building GFA (SF)</label>
                      <input
                        type="number"
                        step={1}
                        value={syncGfa}
                        onChange={(e) => setSyncGfa(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-ink-muted mb-1">Units</label>
                      <input
                        type="number"
                        step={1}
                        value={syncUnits}
                        onChange={(e) => setSyncUnits(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-ink-muted mb-1">In-Place NOI (CAD)</label>
                      <input
                        type="number"
                        step={1}
                        value={syncNoi}
                        onChange={(e) => setSyncNoi(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-ink-muted mb-1">Occupancy (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={syncOccupancy}
                        onChange={(e) => setSyncOccupancy(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-ink-muted mb-1">WALT (Yrs)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={syncWalt}
                        onChange={(e) => setSyncWalt(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Key Information Summary (Directly visible to matched providers)
              </label>
              <textarea
                required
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
              disabled={savingNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {savingNew ? "Publishing..." : "Publish to Data Room"}
            </button>
          </div>
        </form>
      )}

      {/* Discipline Perspective Filter Bar */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-ink-muted">
          Preview what each service provider sees in their portal:
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {PREVIEW_DISCIPLINES.map((d) => {
            const count =
              d.value === "ALL"
                ? docs.length
                : docs.filter((doc) =>
                    parseJsonArray(doc.relevantCategories).includes(d.value)
                  ).length;
            const active = disciplineView === d.value;
            return (
              <button
                key={d.value}
                type="button"
                onClick={() => setDisciplineView(d.value)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? "bg-pine text-white border-pine"
                    : "bg-surface text-ink-secondary border-hairline hover:text-ink"
                }`}
              >
                <span>{d.label}</span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                    active ? "bg-white/20 text-white" : "bg-subtle text-ink-muted"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Documents List */}
      <div className="space-y-3">
        {filteredDocs.length === 0 ? (
          <div className="arch-card rounded-xl p-8 text-center text-sm text-ink-secondary">
            No information packages tagged for this discipline yet. Click &ldquo;Add Info / Upload Doc&rdquo; above.
          </div>
        ) : (
          filteredDocs.map((doc) => {
            const cats = parseJsonArray(doc.relevantCategories);
            const isEditing = editingId === doc.id;
            const typeMeta = DOCUMENT_TYPE_MAP[doc.docType as DocumentType];

            return (
              <article key={doc.id} className="arch-card rounded-xl p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={doc.status} />
                      <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-subtle text-ink-secondary">
                        {typeMeta?.shortLabel ?? doc.docType}
                      </span>
                      {doc.shareWithInvited ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-pine font-medium">
                          <Eye className="w-3.5 h-3.5" />
                          Shared with matched providers
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                          <EyeOff className="w-3.5 h-3.5" />
                          Owner-only (hidden from providers)
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-ink">{doc.title}</h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingId(null) : startEditing(doc))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-subtle text-ink hover:bg-muted"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {doc.status === "REQUESTED" ? "Provide Info" : "Edit / Upload"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === doc.id}
                      onClick={() => toggleShare(doc)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border border-hairline bg-surface text-ink-secondary hover:text-ink"
                      title={doc.shareWithInvited ? "Make private" : "Share with providers"}
                    >
                      {doc.shareWithInvited ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      <span>{doc.shareWithInvited ? "Hide" : "Share"}</span>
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
                          Attach / Replace File (optional)
                        </label>
                        <input
                          type="file"
                          onChange={(e) => setEditFile(e.target.files?.[0] ?? null)}
                          className="w-full text-xs text-ink-secondary"
                        />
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

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-hairline text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-ink-muted mr-1">Visible to:</span>
                    {cats.map((c) => (
                      <CategoryTag
                        key={c}
                        category={
                          SERVICE_CATEGORIES[c as ServiceCategory] ? c : c
                        }
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-ink-muted shrink-0">
                    {doc.fileName && (
                      doc.fileUrl ? (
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
                      )
                    )}
                    <span>Updated {formatDate(doc.updatedAt)}</span>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
