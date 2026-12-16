"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  Receipt,
  Send,
  Shield,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import {
  SERVICE_CATEGORIES,
  formatCurrency,
  formatDate,
  parseJsonArray,
  type ServiceCategory,
} from "@/lib/constants";
import { CategoryTag, StatusBadge } from "@/components/ui";
import type {
  SerializedInterPartyRequest,
  SerializedPortfolioRecord,
  SerializedProjectDocument,
} from "@/components/project/types";

export interface ManagedPropertyItem {
  id: string;
  code: string;
  name: string;
  sponsorName: string;
  sponsorContact: string;
  propertyManagerName: string | null;
  propertyManagerContact: string | null;
  partyVisibilityMode: string;
  allowPmUploads: boolean;
  address: string;
  city: string;
  region: string;
  purchasePrice: number;
  inPlaceNoi: number | null;
  squareFeet: number;
  relatedParties: {
    providerId: string;
    firmName: string;
    category: string;
    categoryLabel: string;
    contactName: string;
    contactTitle: string;
    contactEmail: string;
    relationshipStatus: string;
  }[];
  portfolioRecords: SerializedPortfolioRecord[];
  documents: SerializedProjectDocument[];
  interPartyRequests: SerializedInterPartyRequest[];
}

interface PropertyManagerOperationsSectionProps {
  isAuthorizedPmSession: boolean;
  pmFirmName: string;
  pmContactName: string;
  managedProperties: ManagedPropertyItem[];
  onRefresh: () => Promise<void>;
}

export function PropertyManagerOperationsSection({
  isAuthorizedPmSession,
  pmFirmName,
  pmContactName,
  managedProperties,
  onRefresh,
}: PropertyManagerOperationsSectionProps) {
  const [selectedId, setSelectedId] = useState<string>(managedProperties[0]?.id ?? "");
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [recordType, setRecordType] = useState<"LEASE" | "OPERATING_BILL">("LEASE");
  const [title, setTitle] = useState("");
  const [counterparty, setCounterparty] = useState("");
  const [amountMonthly, setAmountMonthly] = useState("");
  const [areaSqFt, setAreaSqFt] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [savingRecord, setSavingRecord] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [contactTarget, setContactTarget] = useState<
    ManagedPropertyItem["relatedParties"][number] | null
  >(null);
  const [contactSubject, setContactSubject] = useState("");
  const [contactDetails, setContactDetails] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  if (!isAuthorizedPmSession) {
    return (
      <section className="arch-card rounded-xl p-8 text-center max-w-2xl mx-auto space-y-4">
        <div className="w-11 h-11 rounded-full bg-pine-soft text-pine flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold text-ink">
            Property Manager Service Provider Sign-In Required
          </h3>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Viewing all related parties across managed properties and uploading leases or operating bills on behalf of owners is exclusively unlocked for users who sign up as a{" "}
            <strong>Property Manager</strong> under Service Providers.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link
            href="/signup?role=provider&category=PROPERTY_MANAGER"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
          >
            Sign Up as Property Manager (Service Provider)
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-border-strong"
          >
            Log In (Demo PM: pm@harbourstonepm.ca)
          </Link>
        </div>
      </section>
    );
  }

  const activeProperty =
    managedProperties.find((p) => p.id === selectedId) ?? managedProperties[0] ?? null;

  async function handleUploadRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProperty || !title.trim() || !counterparty.trim()) return;
    setSavingRecord(true);
    setError(null);
    setFeedback(null);

    try {
      const fd = new FormData();
      fd.append("recordType", recordType);
      fd.append("title", title.trim());
      fd.append("counterparty", counterparty.trim());
      if (amountMonthly) fd.append("amountMonthly", amountMonthly);
      if (areaSqFt) fd.append("areaSqFt", areaSqFt);
      if (endDate) fd.append("endDate", endDate);
      fd.append("status", status);
      fd.append("notes", notes.trim());
      fd.append("uploadedBy", pmContactName);
      fd.append("uploadedByRole", "PROPERTY_MANAGER");
      fd.append("mirrorToVault", "true");
      if (file) fd.append("file", file);

      const res = await fetch(`/api/projects/${activeProperty.id}/portfolio-records`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to upload record.");
        return;
      }

      setShowUploadForm(false);
      setTitle("");
      setCounterparty("");
      setAmountMonthly("");
      setAreaSqFt("");
      setEndDate("");
      setNotes("");
      setFile(null);
      setFeedback(
        `Uploaded ${recordType === "LEASE" ? "lease" : "operating bill"} on behalf of ${activeProperty.sponsorName} and synced to Portfolio Vault.`
      );
      await onRefresh();
    } finally {
      setSavingRecord(false);
    }
  }

  async function deleteRecord(id: string) {
    await fetch(`/api/portfolio-records/${id}`, { method: "DELETE" });
    await onRefresh();
  }

  async function handleSendToParty(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProperty || !contactTarget || !contactSubject.trim() || !contactDetails.trim()) return;
    setSendingMsg(true);
    try {
      const res = await fetch(`/api/projects/${activeProperty.id}/interparty`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestType: "DOCUMENT_REQUEST",
          fromRole: "PROPERTY_MANAGER",
          fromCategory: "PROPERTY_MANAGER",
          fromName: pmFirmName,
          toRole: "SERVICE_PROVIDER",
          toCategory: contactTarget.category,
          toName: contactTarget.firmName,
          toProviderId: contactTarget.providerId,
          subject: contactSubject.trim(),
          details: contactDetails.trim(),
        }),
      });
      if (res.ok) {
        setContactTarget(null);
        setContactSubject("");
        setContactDetails("");
        setFeedback(`Sent coordination request to ${contactTarget.firmName}.`);
        await onRefresh();
      }
    } finally {
      setSendingMsg(false);
    }
  }

  async function markRequestFulfilled(reqId: string) {
    await fetch(`/api/interparty/${reqId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "FULFILLED",
        responseNote: `Fulfilled by ${pmFirmName} (${pmContactName}) on behalf of Owner.`,
      }),
    });
    await onRefresh();
  }

  return (
    <div className="space-y-5">
      {/* Property Selector Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {managedProperties.map((prop) => {
          const active = prop.id === activeProperty?.id;
          return (
            <button
              key={prop.id}
              type="button"
              onClick={() => {
                setSelectedId(prop.id);
                setFeedback(null);
                setError(null);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors text-left ${
                active
                  ? "bg-pine text-white border-pine shadow-xs"
                  : "bg-surface text-ink border-hairline hover:border-border-strong"
              }`}
            >
              <span className="font-semibold block">{prop.name}</span>
              <span className={`text-[11px] ${active ? "text-white/80" : "text-ink-muted"}`}>
                {prop.city}, {prop.region} · {prop.relatedParties.length} parties
              </span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-pine-soft text-pine text-xs font-medium border border-pine/20">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {activeProperty && (
        <div className="space-y-5">
          {/* Selected Asset Banner */}
          <div className="arch-card rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono text-ink-muted">{activeProperty.code}</span>
                <span className="px-2 py-0.5 rounded bg-subtle text-ink font-medium">
                  Owner: {activeProperty.sponsorName}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium ${
                    activeProperty.allowPmUploads
                      ? "bg-pine-soft text-pine"
                      : "bg-brass-soft text-brass"
                  }`}
                >
                  <Shield className="w-3 h-3" />
                  PM Uploads: {activeProperty.allowPmUploads ? "Authorized" : "Paused by Owner"}
                </span>
              </div>
              <h3 className="text-lg font-semibold text-ink">{activeProperty.name}</h3>
              <p className="text-xs text-ink-secondary">
                {activeProperty.address}, {activeProperty.city}, {activeProperty.region} ·{" "}
                {activeProperty.squareFeet.toLocaleString("en-CA")} SF
                {activeProperty.inPlaceNoi
                  ? ` · NOI ${formatCurrency(activeProperty.inPlaceNoi, "CAD", true)}`
                  : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                id="pm-upload-lease-bill-btn"
                type="button"
                disabled={!activeProperty.allowPmUploads}
                onClick={() => setShowUploadForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {showUploadForm ? "Close Form" : "Upload Lease or Bill for Owner"}
              </button>
              <Link
                href={`/projects/${activeProperty.id}`}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium bg-surface border border-hairline text-ink hover:border-border-strong"
              >
                Open Vault
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Upload Lease / Operating Bill Form */}
          {showUploadForm && (
            <form
              onSubmit={handleUploadRecord}
              className="arch-card rounded-xl p-5 border-pine/30 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-ink">
                  Upload Lease or Operating Bill on Behalf of {activeProperty.sponsorName}
                </h4>
                <div className="flex items-center gap-1.5">
                  {(["LEASE", "OPERATING_BILL"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setRecordType(t);
                        setStatus(t === "LEASE" ? "ACTIVE" : "DUE");
                      }}
                      className={`px-3 py-1 rounded-md text-xs font-semibold border ${
                        recordType === t
                          ? "bg-pine text-white border-pine"
                          : "bg-canvas text-ink-secondary border-hairline"
                      }`}
                    >
                      {t === "LEASE" ? "Lease" : "Operating Bill / Tax"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    {recordType === "LEASE" ? "Lease Title / Unit" : "Bill / Invoice Description"}
                  </label>
                  <input
                    id="pm-record-title"
                    required
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      recordType === "LEASE"
                        ? "e.g., Suite 200 Office Lease — Northline Advisory"
                        : "e.g., Q2 2026 Property Tax & Hydro Statement"
                    }
                    className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    {recordType === "LEASE" ? "Tenant Name" : "Utility / Municipality / Vendor"}
                  </label>
                  <input
                    id="pm-record-counterparty"
                    required
                    type="text"
                    value={counterparty}
                    onChange={(e) => setCounterparty(e.target.value)}
                    placeholder={recordType === "LEASE" ? "e.g., Northline Corp." : "e.g., Toronto Hydro"}
                    className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Monthly Amount (CAD)
                  </label>
                  <input
                    id="pm-record-monthly"
                    type="number"
                    step={1}
                    min={0}
                    value={amountMonthly}
                    onChange={(e) => setAmountMonthly(e.target.value)}
                    placeholder="e.g., 14500"
                    className="w-full px-3 py-2 text-xs font-mono rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>
                {recordType === "LEASE" && (
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                      Leased Area (SF)
                    </label>
                    <input
                      type="number"
                      step={1}
                      min={0}
                      value={areaSqFt}
                      onChange={(e) => setAreaSqFt(e.target.value)}
                      placeholder="e.g., 4200"
                      className="w-full px-3 py-2 text-xs font-mono rounded-md border border-hairline bg-canvas text-ink"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    {recordType === "LEASE" ? "Lease Expiry" : "Due Date"}
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                  >
                    {recordType === "LEASE" ? (
                      <>
                        <option value="ACTIVE">Active Lease</option>
                        <option value="RENEWING">In Renewal</option>
                      </>
                    ) : (
                      <>
                        <option value="DUE">Payment Due</option>
                        <option value="PAID">Paid</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="flex items-center gap-2 px-3 py-2 rounded-md border border-dashed border-border-strong bg-canvas cursor-pointer text-xs text-ink-secondary hover:border-pine">
                  <Upload className="w-4 h-4 text-pine shrink-0" />
                  <span className="truncate">
                    {file ? file.name : "Attach lease PDF, utility bill, or tax invoice (optional)"}
                  </span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Notes for Owner, Lender & Appraiser..."
                  className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                />
              </div>

              {error && (
                <p className="text-xs text-[#a63a2b] bg-[#fbeae7] px-3 py-2 rounded border border-[#ecc4be]">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUploadForm(false)}
                  className="px-3 py-1.5 text-xs text-ink-secondary"
                >
                  Cancel
                </button>
                <button
                  id="pm-submit-record-btn"
                  type="submit"
                  disabled={savingRecord}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {savingRecord ? "Uploading..." : "Publish & Share with Relevant Parties"}
                </button>
              </div>
            </form>
          )}

          {/* Two-Column Operations Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT: All Related Parties */}
            <div className="lg:col-span-5 arch-card rounded-xl p-5 space-y-3">
              <div>
                <h4 className="text-sm font-semibold text-ink flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-pine" />
                  All Related Parties ({activeProperty.relatedParties.length})
                </h4>
                <p className="text-xs text-ink-muted mt-0.5">
                  Every lender, lawyer, appraiser, planner, architect & consultant on this asset.
                </p>
              </div>

              {contactTarget && (
                <form
                  onSubmit={handleSendToParty}
                  className="p-3 rounded-lg bg-canvas border border-pine/30 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">
                      Contact → {contactTarget.firmName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setContactTarget(null)}
                      className="text-ink-muted hover:text-ink"
                    >
                      Close
                    </button>
                  </div>
                  <input
                    required
                    type="text"
                    value={contactSubject}
                    onChange={(e) => setContactSubject(e.target.value)}
                    placeholder="Subject..."
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                  />
                  <textarea
                    required
                    rows={2}
                    value={contactDetails}
                    onChange={(e) => setContactDetails(e.target.value)}
                    placeholder="Request or coordination note on behalf of owner..."
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={sendingMsg}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded text-xs font-semibold bg-pine text-white"
                    >
                      <Send className="w-3 h-3" />
                      {sendingMsg ? "Sending..." : "Send"}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {activeProperty.relatedParties.map((party) => (
                  <div
                    key={party.providerId}
                    className="p-3 rounded-lg bg-canvas border border-hairline space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{party.firmName}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <CategoryTag category={party.category} />
                          <StatusBadge status={party.relationshipStatus} />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setContactTarget(party);
                          setContactSubject(`PM Coordination — ${activeProperty.name}`);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-surface border border-hairline text-ink hover:border-pine shrink-0"
                      >
                        <Mail className="w-3 h-3 text-pine" />
                        Contact
                      </button>
                    </div>
                    <p className="text-[11px] text-ink-secondary truncate">
                      {party.contactName} · <span className="font-mono">{party.contactEmail}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* RIGHT: Leases, Operating Bills & Inter-Party Requests */}
            <div className="lg:col-span-7 space-y-5">
              <div className="arch-card rounded-xl p-5 space-y-3">
                <h4 className="text-sm font-semibold text-ink flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-brass" />
                  Leases & Operating Bills ({activeProperty.portfolioRecords.length})
                </h4>

                {activeProperty.portfolioRecords.length === 0 ? (
                  <p className="text-xs text-ink-muted py-4 text-center">
                    No leases or operating bills uploaded yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {activeProperty.portfolioRecords.map((rec) => {
                      const sharedCats = parseJsonArray(rec.sharedWithCategories);
                      return (
                        <div
                          key={rec.id}
                          className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1.5"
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
                                <span className="text-[10px] font-mono text-ink-muted">
                                  {rec.status}
                                </span>
                              </div>
                              <p className="text-sm font-semibold text-ink mt-1">{rec.title}</p>
                              <p className="text-xs text-ink-secondary">{rec.counterparty}</p>
                            </div>
                            <div className="flex items-start gap-2 shrink-0">
                              <div className="text-right">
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
                              <button
                                type="button"
                                onClick={() => deleteRecord(rec.id)}
                                className="p-1 text-ink-muted hover:text-[#a63a2b]"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-hairline/70 text-[11px] text-ink-muted">
                            <div className="flex flex-wrap items-center gap-1">
                              <span>Shared with:</span>
                              {sharedCats.map((cat) => (
                                <span
                                  key={cat}
                                  className="px-1.5 py-0.5 rounded bg-surface border border-hairline text-ink-secondary"
                                >
                                  {SERVICE_CATEGORIES[cat as ServiceCategory]?.shortLabel ?? cat}
                                </span>
                              ))}
                            </div>
                            {rec.fileName &&
                              (rec.fileUrl ? (
                                <a
                                  href={rec.fileUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-pine font-mono hover:underline"
                                >
                                  <Download className="w-3 h-3" />
                                  {rec.fileName}
                                </a>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-mono">
                                  <FileText className="w-3 h-3 text-pine" />
                                  {rec.fileName}
                                </span>
                              ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="arch-card rounded-xl p-5 space-y-3">
                <h4 className="text-sm font-semibold text-ink flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-pine" />
                  Inter-Party Requests ({activeProperty.interPartyRequests.length})
                </h4>
                <div className="space-y-2">
                  {activeProperty.interPartyRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-3 rounded-lg bg-canvas border border-hairline space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">
                          {req.fromName} → <span className="text-pine">{req.toName}</span>
                        </span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-surface border border-hairline text-ink-secondary">
                          {req.status.replaceAll("_", " ")}
                        </span>
                      </div>
                      <p className="font-semibold text-ink">{req.subject}</p>
                      <p className="text-ink-secondary">{req.details}</p>
                      <div className="flex items-center justify-between pt-1 text-[11px] text-ink-muted">
                        <span>{formatDate(req.createdAt)}</span>
                        {req.status !== "FULFILLED" && (
                          <button
                            type="button"
                            onClick={() => markRequestFulfilled(req.id)}
                            className="inline-flex items-center gap-1 font-semibold text-pine hover:underline"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Mark Fulfilled
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
