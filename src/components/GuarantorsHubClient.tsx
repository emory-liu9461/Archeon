"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Landmark,
  Link2,
  Mail,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import {
  CANADIAN_PROVINCES,
  formatCurrency,
  formatDate,
} from "@/lib/constants";
import type { SerializedGuarantorProfile } from "@/components/project/types";

export interface GuarantorWithProjects extends SerializedGuarantorProfile {
  projectLinks: {
    id: string;
    projectId: string;
    guaranteeType: string;
    guaranteePct: number | null;
    shareWithLenders: boolean;
    project: {
      id: string;
      code: string;
      name: string;
      city: string;
      region: string;
      status: string;
      loanAmount: number;
    };
  }[];
}

interface GuarantorsHubClientProps {
  initialGuarantors: GuarantorWithProjects[];
  projects: { id: string; name: string; city: string; region: string; loanAmount: number }[];
}

const GUARANTEE_TYPES = [
  { value: "FULL_RECOURSE", label: "Full Recourse (100%)" },
  { value: "LIMITED_RECOURSE", label: "Limited Recourse" },
  { value: "NON_RECOURSE_CARVEOUT", label: "Non-Recourse (Bad-Boy Carve-Out)" },
  { value: "COMPLETION_GUARANTEE", label: "Construction Completion Guarantee" },
  { value: "SPONSOR_ONLY", label: "Sponsor Track Record Only" },
] as const;

const CREDIT_BANDS = [
  "780+ (Prime)",
  "740–779 (Strong)",
  "700–739 (Standard)",
  "Under 700",
];

const ENTITY_ROLES = [
  "Principal / Managing Partner",
  "Co-GP Guarantor",
  "Key Principal",
  "Corporate Guarantor",
  "Limited Partner Co-Guarantor",
];

function formatGuaranteeLabel(type: string, pct: number | null) {
  const base =
    GUARANTEE_TYPES.find((g) => g.value === type)?.label ?? type.replaceAll("_", " ");
  return pct ? `${base} (${pct}%)` : base;
}

export function GuarantorsHubClient({
  initialGuarantors,
  projects,
}: GuarantorsHubClientProps) {
  const [guarantors, setGuarantors] = useState<GuarantorWithProjects[]>(initialGuarantors);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form fields
  const [fullName, setFullName] = useState("");
  const [title, setTitle] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Toronto");
  const [province, setProvince] = useState("ON");
  const [residencyStatus, setResidencyStatus] = useState("Canadian Resident");
  const [entityRole, setEntityRole] = useState("Principal / Managing Partner");
  const [netWorth, setNetWorth] = useState("");
  const [liquidAssets, setLiquidAssets] = useState("");
  const [realEstateEquity, setRealEstateEquity] = useState("");
  const [contingentLiabilities, setContingentLiabilities] = useState("");
  const [annualIncome, setAnnualIncome] = useState("");
  const [creditScoreBand, setCreditScoreBand] = useState("780+ (Prime)");
  const [existingPropertiesCount, setExistingPropertiesCount] = useState("");
  const [aumManaged, setAumManaged] = useState("");
  const [yearsCreExperience, setYearsCreExperience] = useState("");
  const [bio, setBio] = useState("");
  const [idKycVerified, setIdKycVerified] = useState(true);
  const [bankruptcyOrDefault, setBankruptcyOrDefault] = useState(false);
  const [pfsFile, setPfsFile] = useState<File | null>(null);
  const [noaFile, setNoaFile] = useState<File | null>(null);
  const [sreoFile, setSreoFile] = useState<File | null>(null);

  // Quick attach-to-project inline picker
  const [attachingId, setAttachingId] = useState<string | null>(null);
  const [attachProjectId, setAttachProjectId] = useState(projects[0]?.id ?? "");
  const [attachType, setAttachType] = useState("LIMITED_RECOURSE");
  const [attachPct, setAttachPct] = useState("50");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function refreshGuarantors() {
    const res = await fetch("/api/guarantors", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setGuarantors(data.guarantors ?? []);
    }
  }

  function resetForm() {
    setEditingId(null);
    setFullName("");
    setTitle("");
    setOrganizationName("");
    setEmail("");
    setPhone("");
    setCity("Toronto");
    setProvince("ON");
    setResidencyStatus("Canadian Resident");
    setEntityRole("Principal / Managing Partner");
    setNetWorth("");
    setLiquidAssets("");
    setRealEstateEquity("");
    setContingentLiabilities("");
    setAnnualIncome("");
    setCreditScoreBand("780+ (Prime)");
    setExistingPropertiesCount("");
    setAumManaged("");
    setYearsCreExperience("");
    setBio("");
    setIdKycVerified(true);
    setBankruptcyOrDefault(false);
    setPfsFile(null);
    setNoaFile(null);
    setSreoFile(null);
  }

  function openCreateForm() {
    resetForm();
    setShowForm(true);
    setFeedback(null);
  }

  function openEditForm(g: GuarantorWithProjects) {
    setEditingId(g.id);
    setFullName(g.fullName);
    setTitle(g.title ?? "");
    setOrganizationName(g.organizationName);
    setEmail(g.email ?? "");
    setPhone(g.phone ?? "");
    setCity(g.city);
    setProvince(g.province);
    setResidencyStatus(g.residencyStatus);
    setEntityRole(g.entityRole);
    setNetWorth(String(g.netWorth || ""));
    setLiquidAssets(String(g.liquidAssets || ""));
    setRealEstateEquity(g.realEstateEquity ? String(g.realEstateEquity) : "");
    setContingentLiabilities(
      g.contingentLiabilities ? String(g.contingentLiabilities) : ""
    );
    setAnnualIncome(g.annualIncome ? String(g.annualIncome) : "");
    setCreditScoreBand(g.creditScoreBand);
    setExistingPropertiesCount(
      g.existingPropertiesCount ? String(g.existingPropertiesCount) : ""
    );
    setAumManaged(g.aumManaged ? String(g.aumManaged) : "");
    setYearsCreExperience(g.yearsCreExperience ? String(g.yearsCreExperience) : "");
    setBio(g.bio ?? "");
    setIdKycVerified(g.idKycVerified);
    setBankruptcyOrDefault(g.bankruptcyOrDefault);
    setPfsFile(null);
    setNoaFile(null);
    setSreoFile(null);
    setShowForm(true);
    setFeedback(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !organizationName.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("fullName", fullName.trim());
      fd.append("title", title.trim());
      fd.append("organizationName", organizationName.trim());
      fd.append("email", email.trim());
      fd.append("phone", phone.trim());
      fd.append("city", city.trim() || "Toronto");
      fd.append("province", province);
      fd.append("residencyStatus", residencyStatus);
      fd.append("entityRole", entityRole);
      fd.append("netWorth", netWorth || "0");
      fd.append("liquidAssets", liquidAssets || "0");
      fd.append("realEstateEquity", realEstateEquity);
      fd.append("contingentLiabilities", contingentLiabilities);
      fd.append("annualIncome", annualIncome);
      fd.append("creditScoreBand", creditScoreBand);
      fd.append("existingPropertiesCount", existingPropertiesCount);
      fd.append("aumManaged", aumManaged);
      fd.append("yearsCreExperience", yearsCreExperience);
      fd.append("bio", bio.trim());
      fd.append("idKycVerified", String(idKycVerified));
      fd.append("bankruptcyOrDefault", String(bankruptcyOrDefault));
      if (pfsFile) fd.append("pfsFile", pfsFile);
      if (noaFile) fd.append("noaFile", noaFile);
      if (sreoFile) fd.append("sreoFile", sreoFile);

      const url = editingId ? `/api/guarantors/${editingId}` : "/api/guarantors";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, { method, body: fd });
      if (res.ok) {
        setShowForm(false);
        resetForm();
        await refreshGuarantors();
        setFeedback(
          editingId
            ? "Individual guarantor profile updated across all linked financing applications."
            : "Created reusable individual guarantor profile — ready to attach to any financing application."
        );
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAttachToProject(guarantorId: string) {
    if (!attachProjectId) return;
    setBusyId(guarantorId);
    try {
      const res = await fetch(`/api/projects/${attachProjectId}/guarantors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guarantorId,
          guaranteeType: attachType,
          guaranteePct: attachPct ? Number(attachPct) : null,
          shareWithLenders: true,
        }),
      });
      if (res.ok) {
        setAttachingId(null);
        await refreshGuarantors();
        setFeedback(
          "Guarantor profile attached to project and synced to its Lender Information Exchange package."
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDetach(projectId: string, guarantorId: string) {
    setBusyId(`${projectId}-${guarantorId}`);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/guarantors?guarantorId=${encodeURIComponent(guarantorId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        await refreshGuarantors();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(guarantorId: string) {
    setBusyId(guarantorId);
    try {
      const res = await fetch(`/api/guarantors/${guarantorId}`, { method: "DELETE" });
      if (res.ok) {
        await refreshGuarantors();
        setFeedback("Guarantor profile removed.");
      }
    } finally {
      setBusyId(null);
    }
  }

  const totalNetWorth = guarantors.reduce((sum, g) => sum + (g.netWorth || 0), 0);
  const totalLiquidity = guarantors.reduce((sum, g) => sum + (g.liquidAssets || 0), 0);
  const docsReadyCount = guarantors.filter((g) => g.pfsFileName && g.noaFileName).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-medium flex items-center gap-1.5">
            <Landmark className="w-3.5 h-3.5" />
            Reusable Lender Underwriting Vault
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink leading-tight">
            Sponsor &amp; Guarantor Profiles
          </h1>
          <p className="text-sm text-ink-secondary max-w-2xl">
            Maintain one verified financial &amp; track-record profile per individual principal or
            guarantor — including Statement of Net Worth (PFS), CRA NOA, and Schedule of Real
            Estate Owned — and reuse it across every Canadian financing application in one click.
          </p>
        </div>

        <button
          type="button"
          id="new-guarantor-profile-btn"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover shadow-xs shrink-0 self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Individual Profile
        </button>
      </section>

      {/* Summary KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="arch-card rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            Individual Profiles
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-ink tabular-nums">
            {guarantors.length}
          </p>
          <p className="text-xs text-ink-secondary mt-0.5">Reusable across all deals</p>
        </div>
        <div className="arch-card rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-pine">
            Combined Net Worth
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-ink tabular-nums">
            {formatCurrency(totalNetWorth, "CAD", true)}
          </p>
          <p className="text-xs text-ink-secondary mt-0.5">Aggregate personal net worth</p>
        </div>
        <div className="arch-card rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            Unencumbered Liquidity
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-ink tabular-nums">
            {formatCurrency(totalLiquidity, "CAD", true)}
          </p>
          <p className="text-xs text-ink-secondary mt-0.5">Cash &amp; marketable securities</p>
        </div>
        <div className="arch-card rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            Lender Docs Ready
          </p>
          <p className="mt-1.5 text-2xl font-mono font-bold text-pine tabular-nums">
            {docsReadyCount}/{guarantors.length}
          </p>
          <p className="text-xs text-ink-secondary mt-0.5">PFS &amp; CRA NOA on file</p>
        </div>
      </section>

      {feedback && (
        <div className="flex items-center justify-between gap-2 text-xs text-pine bg-pine-soft px-4 py-2.5 rounded-lg border border-[#c3dad2]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Create / Edit Individual Profile Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="arch-card rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">
                {editingId
                  ? "Edit Individual Guarantor / Sponsor Profile"
                  : "Create Individual Guarantor / Sponsor Profile"}
              </h2>
              <p className="text-xs text-ink-muted">
                Saved once here and reusable on every CMHC, Schedule I Bank, LifeCo, or bridge loan application.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="text-xs text-ink-muted hover:text-ink"
            >
              Close
            </button>
          </div>

          {/* Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Individual Full Name *
              </label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Elena Vance"
                className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Title / Designation
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Managing Principal, CPA"
                className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Sponsor Entity / Firm *
              </label>
              <input
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="e.g., Northbridge Capital Partners"
                className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Role in Borrowings
              </label>
              <select
                value={entityRole}
                onChange={(e) => setEntityRole(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              >
                {ENTITY_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="elena@northbridge.ca"
                className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  City
                </label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Province
                </label>
                <select
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-md border border-hairline bg-canvas text-ink"
                >
                  {CANADIAN_PROVINCES.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Financial Underwriting Figures */}
          <div className="p-4 rounded-lg bg-canvas border border-hairline space-y-3">
            <p className="text-xs font-semibold text-ink">
              Personal Financial &amp; Sponsorship Underwriting Summary (CAD)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-ink-muted mb-1">
                  Personal Net Worth (CAD) *
                </label>
                <input
                  type="number"
                  required
                  value={netWorth}
                  onChange={(e) => setNetWorth(e.target.value)}
                  placeholder="e.g. 64500000"
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-muted mb-1">
                  Liquid Assets (CAD) *
                </label>
                <input
                  type="number"
                  required
                  value={liquidAssets}
                  onChange={(e) => setLiquidAssets(e.target.value)}
                  placeholder="e.g. 11200000"
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-muted mb-1">
                  Real Estate Equity (CAD)
                </label>
                <input
                  type="number"
                  value={realEstateEquity}
                  onChange={(e) => setRealEstateEquity(e.target.value)}
                  placeholder="e.g. 46000000"
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-muted mb-1">
                  Contingent Liabilities (CAD)
                </label>
                <input
                  type="number"
                  value={contingentLiabilities}
                  onChange={(e) => setContingentLiabilities(e.target.value)}
                  placeholder="e.g. 28000000"
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-muted mb-1">
                  Credit Score Band
                </label>
                <select
                  value={creditScoreBand}
                  onChange={(e) => setCreditScoreBand(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                >
                  {CREDIT_BANDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-ink-muted mb-1">
                  Residency / Tax Status
                </label>
                <select
                  value={residencyStatus}
                  onChange={(e) => setResidencyStatus(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                >
                  <option value="Canadian Resident">Canadian Resident</option>
                  <option value="Canadian Citizen (Non-Resident)">Canadian Citizen (Non-Resident)</option>
                  <option value="Foreign / Non-Resident">Foreign / Non-Resident</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-ink-muted mb-1">
                  CRE AUM Managed (CAD)
                </label>
                <input
                  type="number"
                  value={aumManaged}
                  onChange={(e) => setAumManaged(e.target.value)}
                  placeholder="e.g. 680000000"
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[11px] text-ink-muted mb-1">Properties</label>
                  <input
                    type="number"
                    value={existingPropertiesCount}
                    onChange={(e) => setExistingPropertiesCount(e.target.value)}
                    placeholder="14"
                    className="w-full px-2 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-ink-muted mb-1">Years Exp.</label>
                  <input
                    type="number"
                    value={yearsCreExperience}
                    onChange={(e) => setYearsCreExperience(e.target.value)}
                    placeholder="18"
                    className="w-full px-2 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-ink-muted mb-1">
                Sponsor Track Record &amp; Bio (shared with Lenders)
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="e.g., 18 years acquiring and developing purpose-built rental and mixed-use assets across GTA and Vancouver; 0 loan defaults..."
                className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
              />
            </div>
          </div>

          {/* Reusable Lender Documents */}
          <div className="p-4 rounded-lg bg-canvas border border-hairline space-y-3">
            <p className="text-xs font-semibold text-ink flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-pine" />
              Reusable Underwriting Documents (Upload Once, Reuse Across Every Loan Application)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Personal Financial Statement (PFS / Net Worth)
                </label>
                <input
                  type="file"
                  onChange={(e) => setPfsFile(e.target.files?.[0] ?? null)}
                  className="w-full text-[11px] text-ink-secondary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  CRA Notice of Assessment (NOA / T1)
                </label>
                <input
                  type="file"
                  onChange={(e) => setNoaFile(e.target.files?.[0] ?? null)}
                  className="w-full text-[11px] text-ink-secondary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Schedule of Real Estate Owned (SREO)
                </label>
                <input
                  type="file"
                  onChange={(e) => setSreoFile(e.target.files?.[0] ?? null)}
                  className="w-full text-[11px] text-ink-secondary"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer text-ink-secondary">
                <input
                  type="checkbox"
                  checked={idKycVerified}
                  onChange={(e) => setIdKycVerified(e.target.checked)}
                  className="accent-pine rounded"
                />
                FINTRAC / Canadian KYC ID Verified
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-ink-secondary">
                <input
                  type="checkbox"
                  checked={!bankruptcyOrDefault}
                  onChange={(e) => setBankruptcyOrDefault(!e.target.checked)}
                  className="accent-pine rounded"
                />
                Clean Credit Declaration (Zero Bankruptcies / Loan Defaults)
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-hairline">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="px-3 py-2 text-xs text-ink-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Save Profile Changes"
                  : "Save Reusable Profile"}
            </button>
          </div>
        </form>
      )}

      {/* Individual Profile Cards */}
      <section className="space-y-4">
        {guarantors.length === 0 ? (
          <div className="arch-card rounded-xl p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-ink">No guarantor profiles saved yet</p>
            <p className="text-xs text-ink-secondary">
              Add an individual guarantor or sponsor profile above so their net worth, liquidity,
              and PFS/NOA files are ready to attach to any Canadian financing application.
            </p>
          </div>
        ) : (
          guarantors.map((g) => {
            const isAttaching = attachingId === g.id;
            const linkedProjectIds = new Set(g.projectLinks.map((l) => l.projectId));
            const availableProjects = projects.filter((p) => !linkedProjectIds.has(p.id));

            return (
              <article key={g.id} className="arch-card rounded-xl p-5 space-y-4">
                {/* Band 1: Individual Identity + Actions */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-ink">{g.fullName}</h2>
                      {g.idKycVerified && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-pine-soft text-pine">
                          <ShieldCheck className="w-3 h-3" />
                          KYC Verified
                        </span>
                      )}
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-subtle text-ink-secondary">
                        {g.entityRole}
                      </span>
                      <span className="text-[11px] text-ink-muted">{g.residencyStatus}</span>
                    </div>
                    <p className="text-xs text-ink-secondary flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-medium text-ink">
                        {g.title ? `${g.title} · ` : ""}
                        {g.organizationName}
                      </span>
                      <span className="text-ink-muted">·</span>
                      <span className="inline-flex items-center gap-1 text-ink-muted">
                        <MapPin className="w-3 h-3" />
                        {g.city}, {g.province}
                      </span>
                      {g.email && (
                        <>
                          <span className="text-ink-muted">·</span>
                          <a
                            href={`mailto:${g.email}`}
                            className="inline-flex items-center gap-1 text-pine hover:underline"
                          >
                            <Mail className="w-3 h-3" />
                            {g.email}
                          </a>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setAttachingId(isAttaching ? null : g.id);
                        if (availableProjects[0]) setAttachProjectId(availableProjects[0].id);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      {isAttaching ? "Close" : "Attach to Project"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(g)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-subtle text-ink hover:bg-muted"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit / Docs
                    </button>
                    <button
                      type="button"
                      disabled={busyId === g.id}
                      onClick={() => handleDelete(g.id)}
                      className="p-1.5 text-ink-muted hover:text-[#a63a2b]"
                      title="Delete profile"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Band 2: Underwriting Financial Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-canvas border border-hairline">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                      Personal Net Worth
                    </span>
                    <span className="mt-0.5 text-base font-mono font-bold text-ink block tabular-nums">
                      {formatCurrency(g.netWorth, "CAD", true)}
                    </span>
                    {g.realEstateEquity ? (
                      <span className="text-[11px] font-mono text-ink-muted">
                        RE Equity: {formatCurrency(g.realEstateEquity, "CAD", true)}
                      </span>
                    ) : null}
                  </div>
                  <div className="sm:border-l sm:border-hairline sm:pl-3.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                      Liquid Assets
                    </span>
                    <span className="mt-0.5 text-base font-mono font-bold text-pine block tabular-nums">
                      {formatCurrency(g.liquidAssets, "CAD", true)}
                    </span>
                    {g.contingentLiabilities ? (
                      <span className="text-[11px] font-mono text-ink-muted">
                        Guarantees: {formatCurrency(g.contingentLiabilities, "CAD", true)}
                      </span>
                    ) : null}
                  </div>
                  <div className="sm:border-l sm:border-hairline sm:pl-3.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                      Credit &amp; Standing
                    </span>
                    <span className="mt-0.5 text-sm font-mono font-semibold text-ink block">
                      {g.creditScoreBand}
                    </span>
                    <span className="text-[11px] text-pine block">
                      {g.bankruptcyOrDefault ? "Disclosure on file" : "0 defaults / clean"}
                    </span>
                  </div>
                  <div className="sm:border-l sm:border-hairline sm:pl-3.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                      CRE Track Record
                    </span>
                    <span className="mt-0.5 text-sm font-mono font-semibold text-ink block">
                      {g.aumManaged ? `${formatCurrency(g.aumManaged, "CAD", true)} AUM` : "—"}
                    </span>
                    <span className="text-[11px] text-ink-muted block">
                      {g.existingPropertiesCount ? `${g.existingPropertiesCount} properties` : ""}
                      {g.existingPropertiesCount && g.yearsCreExperience ? " · " : ""}
                      {g.yearsCreExperience ? `${g.yearsCreExperience} yrs exp.` : ""}
                    </span>
                  </div>
                </div>

                {g.bio && (
                  <p className="text-xs text-ink-secondary leading-relaxed">{g.bio}</p>
                )}

                {/* Reusable Underwriting Documents Strip */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                    Lender Files on Profile:
                  </span>
                  {[
                    {
                      label: "Statement of Net Worth (PFS)",
                      fileName: g.pfsFileName,
                      fileUrl: g.pfsFileUrl,
                      updatedAt: g.pfsUpdatedAt,
                    },
                    {
                      label: "CRA NOA / T1",
                      fileName: g.noaFileName,
                      fileUrl: g.noaFileUrl,
                    },
                    {
                      label: "Schedule of Real Estate (SREO)",
                      fileName: g.sreoFileName,
                      fileUrl: g.sreoFileUrl,
                    },
                  ].map((doc) =>
                    doc.fileName ? (
                      doc.fileUrl ? (
                        <a
                          key={doc.label}
                          href={doc.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-pine-soft/80 text-pine border border-[#c3dad2] font-medium hover:underline"
                        >
                          <Download className="w-3 h-3" />
                          <span>{doc.label}</span>
                          <span className="font-mono text-[10px] opacity-80">
                            ({doc.fileName})
                          </span>
                        </a>
                      ) : (
                        <span
                          key={doc.label}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-pine-soft/80 text-pine border border-[#c3dad2] font-medium"
                        >
                          <FileText className="w-3 h-3" />
                          <span>{doc.label}</span>
                          <span className="font-mono text-[10px] opacity-80">
                            ({doc.fileName}
                            {doc.updatedAt ? ` · ${formatDate(doc.updatedAt)}` : ""})
                          </span>
                        </span>
                      )
                    ) : (
                      <button
                        key={doc.label}
                        type="button"
                        onClick={() => openEditForm(g)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-canvas border border-dashed border-border-strong text-ink-muted hover:border-pine hover:text-pine text-[11px]"
                      >
                        <Upload className="w-3 h-3" />
                        Add {doc.label}
                      </button>
                    )
                  )}
                </div>

                {/* Inline Attach to Financing Application Picker */}
                {isAttaching && (
                  <div className="p-3.5 rounded-lg bg-canvas border border-pine/40 space-y-2.5">
                    <p className="text-xs font-semibold text-ink">
                      Attach {g.fullName} to a Project Financing Application
                    </p>
                    {availableProjects.length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        Already attached to every active project in your portfolio.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <select
                          value={attachProjectId}
                          onChange={(e) => setAttachProjectId(e.target.value)}
                          className="sm:col-span-5 px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                        >
                          {availableProjects.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.city}, {p.region})
                            </option>
                          ))}
                        </select>
                        <select
                          value={attachType}
                          onChange={(e) => setAttachType(e.target.value)}
                          className="sm:col-span-4 px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                        >
                          {GUARANTEE_TYPES.map((gt) => (
                            <option key={gt.value} value={gt.value}>
                              {gt.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={attachPct}
                          onChange={(e) => setAttachPct(e.target.value)}
                          placeholder="% share"
                          className="sm:col-span-1 px-2 py-1.5 text-xs font-mono rounded border border-hairline bg-surface text-ink"
                        />
                        <button
                          type="button"
                          disabled={busyId === g.id}
                          onClick={() => handleAttachToProject(g.id)}
                          className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          Attach
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Linked Financing Applications Footer */}
                <div className="pt-3 border-t border-hairline flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                    Attached to Projects ({g.projectLinks.length}):
                  </span>
                  {g.projectLinks.length === 0 ? (
                    <span className="text-ink-muted">Not linked to any financing application yet</span>
                  ) : (
                    g.projectLinks.map((link) => (
                      <span
                        key={link.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-canvas border border-hairline text-ink"
                      >
                        <Building2 className="w-3 h-3 text-pine" />
                        <Link
                          href={`/projects/${link.project.id}?tab=dataroom`}
                          className="font-medium hover:text-pine hover:underline"
                        >
                          {link.project.name}
                        </Link>
                        <span className="text-[10px] font-mono text-ink-muted">
                          · {formatGuaranteeLabel(link.guaranteeType, link.guaranteePct)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDetach(link.projectId, g.id)}
                          className="text-ink-muted hover:text-[#a63a2b] ml-0.5"
                          title="Detach from project"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
