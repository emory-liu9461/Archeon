"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  FolderLock,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Plus,
  Send,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  ASSET_CLASSES,
  DEAL_TYPES,
  SERVICE_CATEGORIES,
  formatCurrency,
  formatDate,
  type ServiceCategory,
} from "@/lib/constants";
import {
  DOCUMENT_TYPE_CATALOG,
  DOCUMENT_TYPE_MAP,
  type DocumentType,
} from "@/lib/information-exchange";
import { getPrimaryDeliverableForCategory } from "@/lib/interparty-routing";
import type {
  ExternalPackageRequestedItem,
  SerializedProjectDocument,
} from "@/components/project/types";

interface SharePayload {
  package: {
    id: string;
    token: string;
    recipientRole: string;
    recipientFirm: string;
    recipientName: string | null;
    recipientEmail: string;
    packageTitle: string;
    message: string | null;
    allowExternalUploads: boolean;
    includeGuarantors: boolean;
    status: string;
    sentAt: string;
    viewedAt: string | null;
    expiresAt: string | null;
  };
  project: {
    id: string;
    code: string;
    name: string;
    sponsorName: string;
    sponsorContact: string;
    sponsorEmail: string;
    address: string;
    city: string;
    region: string;
    currency: string;
    dealType: string;
    assetClass: string;
    purchasePrice: number;
    loanAmount: number;
    squareFeet: number;
    units: number | null;
    inPlaceNoi: number | null;
    occupancyPct: number | null;
    waltYears: number | null;
    targetCloseDate: string;
    description: string;
  };
  sharedDocuments: SerializedProjectDocument[];
  requestedItems: ExternalPackageRequestedItem[];
  uploadedByExternal: SerializedProjectDocument[];
  guarantors: {
    id: string;
    fullName: string;
    title: string | null;
    organizationName: string;
    city: string;
    province: string;
    residencyStatus: string;
    guaranteeType: string;
    guaranteePct: number | null;
    netWorth: number;
    liquidAssets: number;
    creditScoreBand: string;
    aumManaged: number | null;
    yearsCreExperience: number | null;
    pfsFileName: string | null;
    pfsFileUrl: string | null;
  }[];
}

export function ExternalSharePortalClient({ token }: { token: string }) {
  const [data, setData] = useState<SharePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Upload state (for fulfilling a requested item OR uploading an extra deliverable)
  const [activeUploadItemId, setActiveUploadItemId] = useState<string | "EXTRA" | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadDocType, setUploadDocType] = useState<DocumentType>("COMMITMENT_LETTER");
  const [uploadSummary, setUploadSummary] = useState("");
  const [uploaderName, setUploaderName] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  // External party requesting an additional item from the Project Owner
  const [reqTitle, setReqTitle] = useState("");
  const [reqNotes, setReqNotes] = useState("");
  const [sendingReq, setSendingReq] = useState(false);

  const loadPackage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/share/${token}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "This package link is invalid or expired.");
        setData(null);
      } else {
        setData(json);
        if (json.package?.recipientName) {
          setUploaderName((prev) => prev || json.package.recipientName);
        }
        const primary = getPrimaryDeliverableForCategory(json.package?.recipientRole || "LENDER");
        setUploadDocType(primary.docType);
      }
    } catch {
      setError("Unable to load package right now.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadPackage();
  }, [loadPackage]);

  function startUploadForItem(item: ExternalPackageRequestedItem) {
    setActiveUploadItemId(item.id);
    setUploadTitle(item.title);
    if (item.docType && DOCUMENT_TYPE_MAP[item.docType as DocumentType]) {
      setUploadDocType(item.docType as DocumentType);
    } else if (data) {
      setUploadDocType(getPrimaryDeliverableForCategory(data.package.recipientRole).docType);
    }
    setUploadSummary("");
    setUploadFile(null);
    setBanner(null);
  }

  function startExtraUpload() {
    if (!data) return;
    const primary = getPrimaryDeliverableForCategory(data.package.recipientRole);
    setActiveUploadItemId("EXTRA");
    setUploadDocType(primary.docType);
    setUploadTitle(`${primary.label} — ${data.project.name}`);
    setUploadSummary("");
    setUploadFile(null);
    setBanner(null);
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile && !uploadSummary.trim()) return;
    setUploading(true);
    setBanner(null);
    try {
      const fd = new FormData();
      if (activeUploadItemId && activeUploadItemId !== "EXTRA") {
        fd.append("requestedItemId", activeUploadItemId);
      }
      fd.append("title", uploadTitle.trim());
      fd.append("docType", uploadDocType);
      fd.append("summaryData", uploadSummary.trim());
      if (uploaderName.trim()) fd.append("uploaderName", uploaderName.trim());
      if (uploadFile) fd.append("file", uploadFile);

      const res = await fetch(`/api/share/${token}/upload`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (res.ok) {
        setActiveUploadItemId(null);
        setUploadTitle("");
        setUploadSummary("");
        setUploadFile(null);
        setBanner(
          `Uploaded "${json.document?.title || "file"}" directly into ${
            data?.project.sponsorName
          }'s Archeon Project Vault.`
        );
        await loadPackage();
      } else {
        setBanner(json.error || "Upload failed. Please try again.");
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleRequestExtraFromOwner(e: React.FormEvent) {
    e.preventDefault();
    if (!reqTitle.trim()) return;
    setSendingReq(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/share/${token}/request-item`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: reqTitle.trim(),
          notes: reqNotes.trim() || undefined,
          requesterName: uploaderName.trim() || undefined,
        }),
      });
      if (res.ok) {
        setBanner(
          `Requested "${reqTitle.trim()}" from ${data?.project.sponsorName}. It now appears in their Project Vault.`
        );
        setReqTitle("");
        setReqNotes("");
      }
    } finally {
      setSendingReq(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center text-sm text-ink-muted">
        Loading secure external deal package...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20">
        <div className="arch-card rounded-xl p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-brass mx-auto" />
          <h1 className="text-lg font-semibold text-ink">External Package Unavailable</h1>
          <p className="text-sm text-ink-secondary">{error || "Link not found."}</p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
          >
            Go to Archeon Home
          </Link>
        </div>
      </div>
    );
  }

  const { package: pkg, project, sharedDocuments, requestedItems, uploadedByExternal, guarantors } =
    data;
  const roleLabel =
    SERVICE_CATEGORIES[pkg.recipientRole as ServiceCategory]?.shortLabel ?? pkg.recipientRole;
  const assetLabel =
    ASSET_CLASSES.find((a) => a.value === project.assetClass)?.label ?? project.assetClass;
  const dealLabel =
    DEAL_TYPES.find((d) => d.value === project.dealType)?.shortLabel ?? project.dealType;
  const pendingRequestedCount = requestedItems.filter((i) => i.status !== "UPLOADED").length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Secure Guest Access Banner */}
      <section className="arch-card rounded-xl p-5 sm:p-6 space-y-4 border-t-4 border-t-pine">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider">
              <span className="inline-flex items-center gap-1 text-pine font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Archeon External Deal Package
              </span>
              <span className="px-2 py-0.5 rounded bg-pine-soft text-pine font-medium">
                No Account Required
              </span>
              <span className="px-2 py-0.5 rounded bg-subtle text-ink-secondary">
                Prepared for {pkg.recipientFirm} ({roleLabel})
              </span>
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl text-ink leading-tight">
              {pkg.packageTitle}
            </h1>
            <p className="text-xs text-ink-secondary flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="inline-flex items-center gap-1 font-medium text-ink">
                <Building2 className="w-3.5 h-3.5 text-pine" />
                {project.name}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-ink-muted" />
                {project.address}, {project.city}, {project.region}
              </span>
              <span>·</span>
              <span>
                {assetLabel} · {dealLabel}
              </span>
            </p>
          </div>

          <div className="shrink-0 text-left sm:text-right space-y-1 text-xs">
            <p className="text-ink-muted">
              Sent by <strong className="text-ink">{project.sponsorName}</strong>
            </p>
            {project.sponsorEmail ? (
              <a
                href={`mailto:${project.sponsorEmail}`}
                className="inline-flex items-center gap-1 text-pine font-medium hover:underline"
              >
                <Mail className="w-3.5 h-3.5" />
                {project.sponsorContact} ({project.sponsorEmail})
              </a>
            ) : (
              <p className="font-medium text-ink">{project.sponsorContact}</p>
            )}
            {pkg.expiresAt && (
              <p className="text-[11px] text-ink-muted font-mono">
                Link valid until {formatDate(pkg.expiresAt)}
              </p>
            )}
          </div>
        </div>

        {/* Deal KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-canvas border border-hairline text-xs">
          <div>
            <span className="text-[10px] font-mono uppercase text-ink-muted block">
              Project Value / Cost
            </span>
            <span className="font-mono font-semibold text-sm text-ink">
              {formatCurrency(project.purchasePrice, "CAD", true)}
            </span>
          </div>
          <div className="sm:border-l sm:border-hairline sm:pl-3">
            <span className="text-[10px] font-mono uppercase text-ink-muted block">
              Target Financing
            </span>
            <span className="font-mono font-semibold text-sm text-ink">
              {project.loanAmount > 0 ? formatCurrency(project.loanAmount, "CAD", true) : "N/A"}
            </span>
          </div>
          <div className="sm:border-l sm:border-hairline sm:pl-3">
            <span className="text-[10px] font-mono uppercase text-ink-muted block">
              Building &amp; NOI
            </span>
            <span className="font-mono font-semibold text-ink block">
              {project.squareFeet.toLocaleString("en-CA")} SF
              {project.units ? ` · ${project.units} units` : ""}
            </span>
            {project.inPlaceNoi && (
              <span className="text-[11px] font-mono text-ink-muted">
                NOI {formatCurrency(project.inPlaceNoi, "CAD", true)}
              </span>
            )}
          </div>
          <div className="sm:border-l sm:border-hairline sm:pl-3">
            <span className="text-[10px] font-mono uppercase text-ink-muted block">
              Target Close
            </span>
            <span className="font-mono font-semibold text-ink inline-flex items-center gap-1">
              <Calendar className="w-3 h-3 text-pine" />
              {formatDate(project.targetCloseDate)}
            </span>
          </div>
        </div>

        {pkg.message && (
          <div className="p-3.5 rounded-lg bg-pine-soft/45 border border-[#c3dad2] text-xs text-ink">
            <span className="font-semibold text-pine">Message from {project.sponsorContact}: </span>
            {pkg.message}
          </div>
        )}
      </section>

      {banner && (
        <div className="p-3.5 rounded-lg bg-pine-soft border border-[#c3dad2] text-xs font-medium text-pine flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {/* SECTION 1: FILES SHARED BY THE PROJECT OWNER */}
      <section className="arch-card rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-brass font-semibold">
              1. Project Owner Files Shared With You
            </p>
            <h2 className="text-base font-semibold text-ink mt-0.5">
              Deal Data Package ({sharedDocuments.length}{" "}
              {sharedDocuments.length === 1 ? "file" : "files"})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {sharedDocuments.length > 0 && (
              <a
                href={`/api/share/${token}/export`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover transition-colors shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                Download Package (.zip)
              </a>
            )}
            <span className="text-[11px] font-mono text-ink-muted">
              Permissions controlled by {project.sponsorName}
            </span>
          </div>
        </div>

        {sharedDocuments.length === 0 ? (
          <p className="text-xs text-ink-muted italic">
            No vault files were attached to this request package.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sharedDocuments.map((doc) => {
              const meta = DOCUMENT_TYPE_MAP[doc.docType as DocumentType];
              const currentVersion = doc.versionNumber ?? 1;
              const priorVersions = (doc.versions ?? []).filter(
                (v) => v.versionNumber !== currentVersion
              );
              return (
                <div
                  key={doc.id}
                  className="p-4 rounded-lg bg-canvas border border-hairline space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-subtle text-ink-secondary">
                        {meta?.shortLabel ?? doc.docType}
                      </span>
                      <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-pine-soft text-pine">
                        v{currentVersion}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-pine font-semibold">
                      {doc.status}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-ink">{doc.title}</p>
                  {doc.latestChangeNote && (
                    <p className="text-[11px] text-ink-muted">
                      <span className="font-mono font-medium text-pine">v{currentVersion}:</span>{" "}
                      {doc.latestChangeNote}
                    </p>
                  )}
                  <p className="text-xs text-ink-secondary leading-relaxed">{doc.summaryData}</p>
                  <div className="pt-1 flex items-center justify-between gap-2 text-[11px]">
                    {doc.fileName ? (
                      doc.fileUrl && doc.allowDownload !== false ? (
                        <a
                          href={doc.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-pine text-white font-mono hover:bg-pine-hover"
                        >
                          <Download className="w-3 h-3" />
                          {doc.fileName}
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface border border-hairline font-mono text-ink-secondary">
                          {doc.allowDownload === false ? (
                            <Lock className="w-3 h-3 text-brass" />
                          ) : (
                            <FileText className="w-3 h-3 text-pine" />
                          )}
                          {doc.fileName}
                          {doc.allowDownload === false && " (View-Only)"}
                        </span>
                      )
                    ) : (
                      <span className="text-ink-muted">Summary data provided</span>
                    )}
                    <span className="text-ink-muted">{formatDate(doc.updatedAt)}</span>
                  </div>
                  {priorVersions.length > 0 && (
                    <details className="pt-1.5 border-t border-hairline/60 text-[11px]">
                      <summary className="cursor-pointer font-medium text-ink-muted hover:text-pine">
                        Prior versions ({priorVersions.length})
                      </summary>
                      <div className="mt-1.5 space-y-1 pl-2 border-l border-hairline">
                        {priorVersions.map((ver) => (
                          <div
                            key={ver.id}
                            className="flex flex-wrap items-center justify-between gap-2"
                          >
                            <span className="text-ink-secondary">
                              <span className="font-mono font-semibold text-ink">
                                v{ver.versionNumber}
                              </span>{" "}
                              · {ver.changeNote || "Earlier version"} ({formatDate(ver.createdAt)})
                            </span>
                            {ver.fileUrl && doc.allowDownload !== false && (
                              <a
                                href={ver.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="font-mono text-pine hover:underline"
                              >
                                {ver.fileName || "Download"}
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Attached Guarantor Profiles (if enabled by owner) */}
        {guarantors.length > 0 && (
          <div className="pt-4 border-t border-hairline space-y-2.5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
              <Landmark className="w-3.5 h-3.5" />
              Sponsor &amp; Guarantor Financing Package ({guarantors.length})
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {guarantors.map((g) => (
                <div
                  key={g.id}
                  className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{g.fullName}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-pine-soft text-pine">
                      {g.guaranteeType.replace(/_/g, " ")}
                      {g.guaranteePct ? ` (${g.guaranteePct}%)` : ""}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-secondary">
                    {g.title ? `${g.title}, ` : ""}
                    {g.organizationName} · {g.city}, {g.province} ({g.residencyStatus})
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
                    <div>
                      <span className="text-ink-muted block text-[10px]">Net Worth</span>
                      <span className="font-semibold text-ink">
                        {formatCurrency(g.netWorth, "CAD", true)}
                      </span>
                    </div>
                    <div>
                      <span className="text-ink-muted block text-[10px]">Liquidity</span>
                      <span className="font-semibold text-ink">
                        {formatCurrency(g.liquidAssets, "CAD", true)}
                      </span>
                    </div>
                    <div>
                      <span className="text-ink-muted block text-[10px]">Credit</span>
                      <span className="font-semibold text-ink">{g.creditScoreBand}</span>
                    </div>
                  </div>
                  {g.pfsFileName && g.pfsFileUrl && (
                    <a
                      href={g.pfsFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-pine hover:underline pt-1"
                    >
                      <Download className="w-3 h-3" />
                      {g.pfsFileName}
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* SECTION 2: DOCUMENTS REQUESTED FROM THE EXTERNAL LENDER / CONSULTANT */}
      <section className="arch-card rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-semibold">
              2. Documents Requested From {pkg.recipientFirm}
            </p>
            <h2 className="text-base font-semibold text-ink mt-0.5">
              {requestedItems.length > 0
                ? `${requestedItems.length - pendingRequestedCount} of ${requestedItems.length} requested items uploaded`
                : "Upload your deliverables directly into the Project Owner's Vault"}
            </h2>
          </div>

          {pkg.allowExternalUploads && (
            <button
              type="button"
              onClick={startExtraUpload}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover shadow-xs self-start sm:self-auto"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Additional File
            </button>
          )}
        </div>

        {requestedItems.length > 0 && (
          <div className="space-y-2.5">
            {requestedItems.map((item) => {
              const isDone = item.status === "UPLOADED";
              const isOpen = activeUploadItemId === item.id;
              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-lg border space-y-3 ${
                    isDone
                      ? "bg-pine-soft/40 border-[#c3dad2]"
                      : "bg-canvas border-hairline"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-pine shrink-0" />
                        ) : (
                          <FolderLock className="w-4 h-4 text-brass shrink-0" />
                        )}
                        <p className="text-sm font-semibold text-ink">{item.title}</p>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                            isDone
                              ? "bg-pine text-white"
                              : "bg-brass-soft text-brass"
                          }`}
                        >
                          {isDone ? "Uploaded to Vault" : "Requested"}
                        </span>
                      </div>
                      {item.notes && (
                        <p className="text-xs text-ink-secondary">{item.notes}</p>
                      )}
                      {item.fileName && (
                        <p className="text-[11px] font-mono text-pine">
                          File received: {item.fileName}
                        </p>
                      )}
                    </div>

                    {pkg.allowExternalUploads && (
                      <button
                        type="button"
                        onClick={() =>
                          isOpen ? setActiveUploadItemId(null) : startUploadForItem(item)
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold shrink-0 ${
                          isDone
                            ? "bg-surface border border-hairline text-ink-secondary hover:border-pine hover:text-pine"
                            : "bg-pine text-white hover:bg-pine-hover"
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {isOpen ? "Close" : isDone ? "Upload Revision" : "Upload File"}
                      </button>
                    )}
                  </div>

                  {isOpen && (
                    <form
                      onSubmit={handleUploadSubmit}
                      className="p-4 rounded-lg bg-surface border border-pine/40 space-y-3 text-xs"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                            Document Title
                          </label>
                          <input
                            required
                            value={uploadTitle}
                            onChange={(e) => setUploadTitle(e.target.value)}
                            className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                            Your Name / Contact
                          </label>
                          <input
                            value={uploaderName}
                            onChange={(e) => setUploaderName(e.target.value)}
                            placeholder="e.g., David Chen, VP Lending"
                            className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                            Document Category
                          </label>
                          <select
                            value={uploadDocType}
                            onChange={(e) => setUploadDocType(e.target.value as DocumentType)}
                            className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink"
                          >
                            {DOCUMENT_TYPE_CATALOG.map((dt) => (
                              <option key={dt.type} value={dt.type}>
                                {dt.shortLabel} — {dt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                            Attach File (PDF, XLSX, DOCX)
                          </label>
                          <input
                            type="file"
                            onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                            className="w-full text-xs text-ink-secondary"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                          Key Terms / Notes for Project Owner
                        </label>
                        <textarea
                          rows={2}
                          value={uploadSummary}
                          onChange={(e) => setUploadSummary(e.target.value)}
                          placeholder="e.g., Committed CA$34.0M 5-yr fixed @ 5.10%; closing conditions attached."
                          className="w-full px-3 py-1.5 rounded border border-hairline bg-canvas text-ink"
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveUploadItemId(null)}
                          className="px-3 py-1.5 text-xs text-ink-secondary"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={uploading || (!uploadFile && !uploadSummary.trim())}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {uploading ? "Uploading..." : "Upload to Owner's Vault"}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Extra Deliverable Upload Form */}
        {activeUploadItemId === "EXTRA" && (
          <form
            onSubmit={handleUploadSubmit}
            className="p-4 rounded-lg bg-canvas border border-pine/40 space-y-3 text-xs"
          >
            <p className="font-semibold text-ink">
              Upload Additional File to {project.sponsorName}&apos;s Vault
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Document title (e.g., Financing Commitment Letter)"
                className="px-3 py-1.5 rounded border border-hairline bg-surface text-ink"
              />
              <select
                value={uploadDocType}
                onChange={(e) => setUploadDocType(e.target.value as DocumentType)}
                className="px-3 py-1.5 rounded border border-hairline bg-surface text-ink"
              >
                {DOCUMENT_TYPE_CATALOG.map((dt) => (
                  <option key={dt.type} value={dt.type}>
                    {dt.shortLabel}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                value={uploaderName}
                onChange={(e) => setUploaderName(e.target.value)}
                placeholder="Your name / title"
                className="px-3 py-1.5 rounded border border-hairline bg-surface text-ink"
              />
              <input
                type="file"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                className="text-xs text-ink-secondary"
              />
            </div>
            <textarea
              rows={2}
              value={uploadSummary}
              onChange={(e) => setUploadSummary(e.target.value)}
              placeholder="Summary or conditions..."
              className="w-full px-3 py-1.5 rounded border border-hairline bg-surface text-ink"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveUploadItemId(null)}
                className="px-3 py-1.5 text-xs text-ink-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading || (!uploadFile && !uploadSummary.trim())}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploading ? "Uploading..." : "Upload File"}
              </button>
            </div>
          </form>
        )}

        {/* History of files uploaded by this external party */}
        {uploadedByExternal.length > 0 && (
          <div className="pt-3 border-t border-hairline space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
              Files You Have Uploaded to This Project ({uploadedByExternal.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {uploadedByExternal.map((doc) => (
                <div
                  key={doc.id}
                  className="p-3 rounded-lg bg-pine-soft/35 border border-[#c3dad2] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-ink truncate">{doc.title}</p>
                    <p className="text-[11px] text-ink-muted truncate">
                      {doc.fileName || "Summary note"} · {formatDate(doc.updatedAt)}
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-pine shrink-0" />
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* SECTION 3: REQUEST ADDITIONAL ITEMS FROM PROJECT OWNER */}
      <section className="arch-card rounded-xl p-5 space-y-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
            Need Additional Documents from {project.sponsorName}?
          </p>
          <p className="text-xs text-ink-secondary">
            Send a request directly to the Project Owner&apos;s Vault (e.g., updated rent roll, 2nd
            guarantor net worth statement, or signed estoppel).
          </p>
        </div>
        <form onSubmit={handleRequestExtraFromOwner} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            required
            value={reqTitle}
            onChange={(e) => setReqTitle(e.target.value)}
            placeholder="Document needed (e.g., Signed 2025 Corporate Tax Returns)"
            className="sm:col-span-5 px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
          />
          <input
            value={reqNotes}
            onChange={(e) => setReqNotes(e.target.value)}
            placeholder="Optional instructions or due date..."
            className="sm:col-span-5 px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
          />
          <button
            type="submit"
            disabled={sendingReq || !reqTitle.trim()}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {sendingReq ? "Sending..." : "Request"}
          </button>
        </form>
      </section>
    </div>
  );
}
