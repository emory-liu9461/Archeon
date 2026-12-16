"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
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
import { useAuth } from "@/components/AuthProvider";
import type {
  SerializedInterPartyRequest,
  SerializedPortfolioRecord,
  SerializedProjectDocument,
} from "@/components/project/types";

interface RelatedParty {
  providerId: string;
  firmName: string;
  category: string;
  categoryLabel: string;
  contactName: string;
  contactTitle: string;
  contactEmail: string;
  hqCity: string;
  hqRegion: string;
  relationshipStatus: "AWARDED" | "SHORTLISTED" | "BID_SUBMITTED" | "INVITED";
  requirementTitle: string;
}

interface ManagedProperty {
  id: string;
  code: string;
  name: string;
  sponsorName: string;
  sponsorContact: string;
  propertyManagerName: string | null;
  propertyManagerContact: string | null;
  partyVisibilityMode: string;
  allowInterPartyContact: boolean;
  allowCrossProviderRequests: boolean;
  allowPmUploads: boolean;
  autoRouteDeliverables: boolean;
  address: string;
  city: string;
  region: string;
  purchasePrice: number;
  inPlaceNoi: number | null;
  occupancyPct: number | null;
  squareFeet: number;
  relatedParties: RelatedParty[];
  portfolioRecords: SerializedPortfolioRecord[];
  documents: SerializedProjectDocument[];
  interPartyRequests: SerializedInterPartyRequest[];
}

export default function PropertyManagerHubPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<ManagedProperty[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  // Upload Lease / Operating Bill Form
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
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // PM Contact / Request Party Modal Inline
  const [contactTarget, setContactTarget] = useState<RelatedParty | null>(null);
  const [contactSubject, setContactSubject] = useState("");
  const [contactDetails, setContactDetails] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  const loadPortfolio = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/property-manager", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects);
        setSelectedId((prev) =>
          prev && data.projects.some((p: ManagedProperty) => p.id === prev)
            ? prev
            : data.projects[0]?.id ?? ""
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortfolio();
  }, [loadPortfolio]);

  const activeProperty = projects.find((p) => p.id === selectedId) ?? projects[0] ?? null;

  async function handleUploadRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProperty || !title.trim() || !counterparty.trim()) return;
    setSavingRecord(true);
    setUploadError(null);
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
      fd.append(
        "uploadedBy",
        user?.role === "PROPERTY_MANAGER"
          ? user.name
          : activeProperty.propertyManagerContact || "Claire Tremblay, CPM"
      );
      fd.append("uploadedByRole", "PROPERTY_MANAGER");
      fd.append("mirrorToVault", "true");
      if (file) {
        fd.append("file", file);
      }

      const res = await fetch(`/api/projects/${activeProperty.id}/portfolio-records`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || "Upload failed.");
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
      await loadPortfolio();
    } finally {
      setSavingRecord(false);
    }
  }

  async function deleteRecord(id: string) {
    await fetch(`/api/portfolio-records/${id}`, { method: "DELETE" });
    await loadPortfolio();
  }

  async function handleSendToParty(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProperty || !contactTarget || !contactSubject.trim() || !contactDetails.trim()) return;
    setSendingMessage(true);
    try {
      const res = await fetch(`/api/projects/${activeProperty.id}/interparty`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestType: "DOCUMENT_REQUEST",
          fromRole: "PROPERTY_MANAGER",
          fromCategory: "PROPERTY_MANAGER",
          fromName:
            user?.role === "PROPERTY_MANAGER"
              ? user.organizationName
              : activeProperty.propertyManagerName || "Harbourstone Property Management Inc.",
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
        await loadPortfolio();
      }
    } finally {
      setSendingMessage(false);
    }
  }

  async function markRequestFulfilled(reqId: string) {
    await fetch(`/api/interparty/${reqId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "FULFILLED",
        responseNote: "Fulfilled by Property Manager on behalf of Owner.",
      }),
    });
    await loadPortfolio();
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-sm text-ink-muted">
        Loading Property Manager Hub...
      </div>
    );
  }

  const totalLeases = projects.reduce(
    (sum, p) => sum + p.portfolioRecords.filter((r) => r.recordType === "LEASE").length,
    0
  );
  const totalBills = projects.reduce(
    (sum, p) => sum + p.portfolioRecords.filter((r) => r.recordType === "OPERATING_BILL").length,
    0
  );
  const totalParties = projects.reduce((sum, p) => sum + p.relatedParties.length, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div className="space-y-1.5">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-pine font-medium">
            Property Manager Integration · Acting on Behalf of Owners
          </p>
          <h1 className="font-editorial text-4xl text-ink leading-tight">
            Managed Portfolio & Related Parties Hub
          </h1>
          <p className="text-sm text-ink-secondary max-w-2xl">
            View every lender, lawyer, appraiser, planner, architect, and consultant across managed assets, upload leases and operating bills on the owner&apos;s behalf, and coordinate inter-party deliverables.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-3.5 py-2 rounded-lg bg-surface border border-hairline text-xs">
            <p className="text-[10px] font-mono uppercase text-ink-muted">Active PM Desk</p>
            <p className="font-semibold text-ink">
              {user?.role === "PROPERTY_MANAGER"
                ? `${user.name} · ${user.organizationName}`
                : "Claire Tremblay, CPM · Harbourstone PM"}
            </p>
          </div>
        </div>
      </section>

      {/* Portfolio KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="arch-card rounded-lg p-4">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">Managed Assets</p>
          <p className="mt-1 text-2xl font-mono font-semibold text-ink">{projects.length}</p>
        </div>
        <div className="arch-card rounded-lg p-4">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">Connected Parties</p>
          <p className="mt-1 text-2xl font-mono font-semibold text-pine">{totalParties}</p>
        </div>
        <div className="arch-card rounded-lg p-4">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">Active Leases</p>
          <p className="mt-1 text-2xl font-mono font-semibold text-ink">{totalLeases}</p>
        </div>
        <div className="arch-card rounded-lg p-4">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">Operating Bills</p>
          <p className="mt-1 text-2xl font-mono font-semibold text-brass">{totalBills}</p>
        </div>
      </section>

      {/* Property Selector Pills */}
      <section className="flex flex-wrap items-center gap-2">
        {projects.map((prop) => {
          const active = prop.id === activeProperty?.id;
          return (
            <button
              key={prop.id}
              type="button"
              onClick={() => {
                setSelectedId(prop.id);
                setFeedback(null);
                setUploadError(null);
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
      </section>

      {feedback && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-pine-soft text-pine text-xs font-medium border border-pine/20">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {activeProperty && (
        <div className="space-y-6">
          {/* Selected Asset Context Banner */}
          <section className="arch-card rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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
                  PM Uploads: {activeProperty.allowPmUploads ? "Authorized by Owner" : "Paused by Owner"}
                </span>
                <span className="px-2 py-0.5 rounded bg-canvas border border-hairline text-ink-secondary">
                  Visibility: {activeProperty.partyVisibilityMode.replaceAll("_", " ")}
                </span>
              </div>
              <h2 className="text-xl font-semibold text-ink">{activeProperty.name}</h2>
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
                Open Property Room
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </section>

          {/* Upload Lease / Operating Bill on Behalf of Owner Form */}
          {showUploadForm && (
            <form
              onSubmit={handleUploadRecord}
              className="arch-card rounded-xl p-6 border-pine/30 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-ink">
                    Upload Lease or Operating Bill on Behalf of {activeProperty.sponsorName}
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Saved to the asset&apos;s operations ledger and mirrored to the Portfolio Vault (auto-shared with Lender, Appraiser & Tax per owner permissions).
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(["LEASE", "OPERATING_BILL"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setRecordType(t);
                        setStatus(t === "LEASE" ? "ACTIVE" : "DUE");
                      }}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold border ${
                        recordType === t
                          ? "bg-pine text-white border-pine"
                          : "bg-canvas text-ink-secondary border-hairline"
                      }`}
                    >
                      {t === "LEASE" ? "Commercial Lease" : "Operating Bill / Tax"}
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
                        ? "e.g., Suite 200 Office Lease — Northline Advisory (4,200 SF)"
                        : "e.g., Q2 2026 Municipal Property Tax & Hydro Statement"
                    }
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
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
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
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
                    className="w-full px-3 py-2 text-sm font-mono rounded-md border border-hairline bg-canvas text-ink"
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
                      className="w-full px-3 py-2 text-sm font-mono rounded-md border border-hairline bg-canvas text-ink"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    {recordType === "LEASE" ? "Lease Expiry Date" : "Due Date"}
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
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
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Attach PDF / CSV / Statement (optional)
                  </label>
                  <label className="flex items-center gap-2 px-3 py-2 rounded-md border border-dashed border-border-strong bg-canvas cursor-pointer text-xs text-ink-secondary hover:border-pine">
                    <Upload className="w-4 h-4 text-pine shrink-0" />
                    <span className="truncate">
                      {file ? file.name : "Choose lease PDF, utility bill, or tax invoice..."}
                    </span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Notes for Owner, Lender & Appraiser
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g., NNN lease with 3% annual steps; 100% TMI recovery"
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>
              </div>

              {uploadError && (
                <p className="text-xs text-[#a63a2b] bg-[#fbeae7] px-3 py-2 rounded border border-[#ecc4be]">
                  {uploadError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUploadForm(false)}
                  className="px-3.5 py-2 text-xs text-ink-secondary"
                >
                  Cancel
                </button>
                <button
                  id="pm-submit-record-btn"
                  type="submit"
                  disabled={savingRecord}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {savingRecord ? "Uploading..." : "Publish & Share with Relevant Parties"}
                </button>
              </div>
            </form>
          )}

          {/* Main 2-Column Workspace: All Related Parties (Left) + Leases/Bills & Inter-Party Queue (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: All Related Parties Directory */}
            <section className="lg:col-span-5 arch-card rounded-xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-ink flex items-center gap-2">
                  <Users className="w-4 h-4 text-pine" />
                  All Related Parties ({activeProperty.relatedParties.length})
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  Complete roster of lenders, lawyers, appraisers, planners, architects & engineers connected to this property.
                </p>
              </div>

              {contactTarget && (
                <form
                  onSubmit={handleSendToParty}
                  className="p-3.5 rounded-lg bg-canvas border border-pine/30 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">
                      Request / Message → {contactTarget.firmName}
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
                    placeholder="Message or item requested on behalf of owner..."
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={sendingMessage}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded text-xs font-semibold bg-pine text-white"
                    >
                      <Send className="w-3 h-3" />
                      {sendingMessage ? "Sending..." : "Send"}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2.5">
                {activeProperty.relatedParties.map((party) => (
                  <div
                    key={party.providerId}
                    className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-2"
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
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-surface border border-hairline text-ink hover:border-pine shrink-0"
                      >
                        <Mail className="w-3 h-3 text-pine" />
                        Contact
                      </button>
                    </div>
                    <p className="text-[11px] text-ink-secondary">
                      {party.contactName} ({party.contactTitle}) ·{" "}
                      <span className="font-mono">{party.contactEmail}</span>
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* RIGHT: Leases & Operating Bills + Inter-Party Requests */}
            <div className="lg:col-span-7 space-y-6">
              {/* Leases & Operating Bills Ledger */}
              <section className="arch-card rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-ink flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-brass" />
                      Leases & Operating Bills ({activeProperty.portfolioRecords.length})
                    </h3>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Uploaded on behalf of {activeProperty.sponsorName} and shared automatically with relevant specialists.
                    </p>
                  </div>
                </div>

                {activeProperty.portfolioRecords.length === 0 ? (
                  <p className="text-xs text-ink-muted py-6 text-center">
                    No leases or operating bills uploaded for this property yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {activeProperty.portfolioRecords.map((rec) => {
                      const sharedCats = parseJsonArray(rec.sharedWithCategories);
                      return (
                        <div
                          key={rec.id}
                          className="p-4 rounded-lg bg-canvas border border-hairline space-y-2"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded font-medium ${
                                    rec.recordType === "LEASE"
                                      ? "bg-pine-soft text-pine"
                                      : "bg-brass-soft text-brass"
                                  }`}
                                >
                                  {rec.recordType === "LEASE" ? "Lease" : "Operating Bill"}
                                </span>
                                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-surface border border-hairline text-ink-secondary">
                                  {rec.status}
                                </span>
                                {rec.areaSqFt && (
                                  <span className="text-[11px] font-mono text-ink-muted">
                                    {rec.areaSqFt.toLocaleString("en-CA")} SF
                                  </span>
                                )}
                              </div>
                              <h4 className="text-sm font-semibold text-ink mt-1">{rec.title}</h4>
                              <p className="text-xs text-ink-secondary">{rec.counterparty}</p>
                            </div>

                            <div className="flex items-start gap-3 shrink-0">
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
                                title="Delete record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {rec.notes && (
                            <p className="text-xs text-ink-secondary">{rec.notes}</p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-hairline/70 text-[11px]">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-ink-muted mr-1">Shared with:</span>
                              {sharedCats.map((cat) => (
                                <span
                                  key={cat}
                                  className="px-1.5 py-0.5 rounded bg-surface border border-hairline text-ink-secondary"
                                >
                                  {SERVICE_CATEGORIES[cat as ServiceCategory]?.shortLabel ?? cat}
                                </span>
                              ))}
                            </div>
                            <div className="flex items-center gap-2 text-ink-muted">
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
                              <span>Uploaded by {rec.uploadedBy}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Inter-Party Coordination Queue */}
              <section className="arch-card rounded-xl p-5 space-y-3">
                <h3 className="text-base font-semibold text-ink flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-pine" />
                  Inter-Party Requests & Handoffs ({activeProperty.interPartyRequests.length})
                </h3>
                {activeProperty.interPartyRequests.length === 0 ? (
                  <p className="text-xs text-ink-muted py-4 text-center">
                    No active inter-party requests on this property.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {activeProperty.interPartyRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-ink">
                            {req.fromName} → <span className="text-pine">{req.toName}</span>
                          </span>
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-surface border border-hairline text-ink-secondary">
                            {req.status.replaceAll("_", " ")}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-ink">{req.subject}</p>
                        <p className="text-xs text-ink-secondary">{req.details}</p>
                        <div className="flex items-center justify-between pt-1 text-[11px] text-ink-muted">
                          <span>{formatDate(req.createdAt)}</span>
                          {req.status !== "FULFILLED" && (
                            <button
                              type="button"
                              onClick={() => markRequestFulfilled(req.id)}
                              className="inline-flex items-center gap-1 font-semibold text-pine hover:underline"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Mark Fulfilled for Owner
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
