"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  FolderOpen,
  MapPin,
  Plus,
  Send,
  Sliders,
} from "lucide-react";
import {
  ASSET_CLASSES,
  CANADIAN_PROVINCES,
  DEAL_TYPES,
  PROPERTY_ENTRY_TYPES,
  SERVICE_CATEGORIES,
  formatCurrency,
  formatDate,
  parseJsonArray,
  type ServiceCategory,
} from "@/lib/constants";
import { DOCUMENT_TYPE_MAP, type DocumentType } from "@/lib/information-exchange";
import { CategoryTag, MatchScorePill, StatusBadge } from "@/components/ui";
import { useAuth } from "@/components/AuthProvider";
import type {
  SerializedBid,
  SerializedProjectDocument,
  SerializedProvider,
} from "@/components/project/types";

interface MatchingProjectType {
  propertyCategory: string;
  label: string;
  whyNeeded: string;
  urgency: string;
}

interface ProviderOpportunity {
  requirement: {
    id: string;
    category: string;
    title: string;
    priority: string;
    status: string;
    scopeSummary: string;
    targetBudget: number | null;
    dueDate: string | null;
  };
  project: {
    id: string;
    code: string;
    name: string;
    sponsorName: string;
    dealType: string;
    assetClass: string;
    propertyCategory?: string;
    city: string;
    region: string;
    purchasePrice: number;
    loanAmount: number;
    squareFeet: number;
    lotAreaSqFt?: number | null;
    storeys?: number | null;
    zoningCode?: string | null;
    units?: number | null;
    inPlaceNoi?: number | null;
    occupancyPct?: number | null;
    waltYears?: number | null;
    statsVerifiedFromDocs?: boolean;
    targetCloseDate: string;
  };
  relevantDocuments: SerializedProjectDocument[];
  invitation: {
    id: string;
    status: string;
    message: string | null;
  } | null;
  existingBid: SerializedBid | null;
  matchScore: number;
  matchTier: string;
  matchReasons: string[];
  matchCaveats: string[];
}

interface ProviderBidWithProject extends SerializedBid {
  requirement: {
    id: string;
    category: string;
    title: string;
    project: {
      id: string;
      code: string;
      name: string;
      city: string;
      region: string;
    };
  };
}

interface ProviderPortalClientProps {
  allProviders: SerializedProvider[];
}

export function ProviderPortalClient({ allProviders }: ProviderPortalClientProps) {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const queryId = searchParams.get("id");
  const initialProviderId =
    queryId && allProviders.some((p) => p.id === queryId)
      ? queryId
      : user?.providerId && allProviders.some((p) => p.id === user.providerId)
        ? user.providerId
        : allProviders.find((p) => p.slug === "meridian-commercial-debt")?.id ??
          allProviders[0]?.id ??
          "";

  const [selectedProviderId, setSelectedProviderId] = useState(initialProviderId);
  const [provider, setProvider] = useState<
    (SerializedProvider & { bids: ProviderBidWithProject[] }) | null
  >(null);
  const [opportunities, setOpportunities] = useState<ProviderOpportunity[]>([]);
  const [matchingProjectTypes, setMatchingProjectTypes] = useState<MatchingProjectType[]>([]);
  const [projectTypeFilter, setProjectTypeFilter] = useState<string>("ALL");
  const [expandedDocsReqId, setExpandedDocsReqId] = useState<string | null>(null);
  const [requestingProjectId, setRequestingProjectId] = useState<string | null>(null);
  const [reqDocTitle, setReqDocTitle] = useState("");
  const [reqDocNotes, setReqDocNotes] = useState("");
  const [sendingInfoReq, setSendingInfoReq] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"rfps" | "bids" | "profile">("rfps");

  // Active bid composer state
  const [biddingOpp, setBiddingOpp] = useState<ProviderOpportunity | null>(null);
  const [submittingBid, setSubmittingBid] = useState(false);
  const [bidSuccess, setBidSuccess] = useState<{ projectId: string; projectName: string } | null>(
    null
  );

  // Bid fields
  const [summary, setSummary] = useState("");
  const [turnaroundDays, setTurnaroundDays] = useState(14);
  const [assumptions, setAssumptions] = useState("");
  // Non-lender fields
  const [feeAmount, setFeeAmount] = useState(11000);
  const [feeType, setFeeType] = useState("FIXED");
  const [retainerAmount, setRetainerAmount] = useState(2500);
  const [deliverablesText, setDeliverablesText] = useState(
    "Full Lender-Compliant Report PDF\nDual Sponsor & Senior Lender Reliance Letters\n10-Year Capital / Market Schedule"
  );
  // Lender fields
  const [loanAmount, setLoanAmount] = useState(25_000_000);
  const [ltvPercent, setLtvPercent] = useState(70);
  const [interestRate, setInterestRate] = useState(5.15);
  const [rateType, setRateType] = useState("FIXED");
  const [rateSpread, setRateSpread] = useState("5Y GoC + 165 bps");
  const [termYears, setTermYears] = useState(5);
  const [amortizationYears, setAmortizationYears] = useState(30);
  const [originationFeePct, setOriginationFeePct] = useState(0.5);
  const [recourse, setRecourse] = useState("NON_RECOURSE");
  const [prepayment, setPrepayment] = useState("Yield Maintenance / Open final 90 days");

  // Profile editor state
  const [editTagline, setEditTagline] = useState("");
  const [editAvailability, setEditAvailability] = useState("AVAILABLE");
  const [editMinSize, setEditMinSize] = useState(5_000_000);
  const [editMaxSize, setEditMaxSize] = useState(100_000_000);
  const [editTurnaround, setEditTurnaround] = useState(14);
  const [editFeeRange, setEditFeeRange] = useState("");
  const [editRegions, setEditRegions] = useState<string[]>([]);
  const [editAssets, setEditAssets] = useState<string[]>([]);
  const [editCreds, setEditCreds] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const loadProvider = useCallback(async (id: string) => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/providers/${id}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProvider(data.provider);
        setOpportunities(data.opportunities);
        setMatchingProjectTypes(data.matchingProjectTypes ?? []);
        setProjectTypeFilter("ALL");
        setExpandedDocsReqId(data.opportunities?.[0]?.requirement?.id ?? null);

        // Sync profile editor
        setEditTagline(data.provider.tagline);
        setEditAvailability(data.provider.availability);
        setEditMinSize(data.provider.minDealSize);
        setEditMaxSize(data.provider.maxDealSize);
        setEditTurnaround(data.provider.typicalTurnaroundDays);
        setEditFeeRange(data.provider.typicalFeeRange);
        setEditRegions(parseJsonArray(data.provider.regionsServed));
        setEditAssets(parseJsonArray(data.provider.assetClasses));
        setEditCreds(parseJsonArray(data.provider.credentials).join(", "));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProvider(selectedProviderId);
    setBiddingOpp(null);
    setBidSuccess(null);
    setProfileSaved(false);
  }, [selectedProviderId, loadProvider]);

  function openBidComposer(opp: ProviderOpportunity) {
    setBiddingOpp(opp);
    setBidSuccess(null);
    setTurnaroundDays(provider?.typicalTurnaroundDays ?? 14);
    if (opp.requirement.category === "LENDER") {
      const targetLoan = opp.project.loanAmount || Math.round(opp.project.purchasePrice * 0.65);
      setLoanAmount(targetLoan);
      setLtvPercent(
        opp.project.purchasePrice > 0
          ? Math.round((targetLoan / opp.project.purchasePrice) * 1000) / 10
          : 65
      );
      setSummary(
        `Institutional Canadian financing execution tailored for ${opp.project.name} in ${opp.project.city}, ${opp.project.region}. Direct balance-sheet credit committee with fast closing certainty.`
      );
      setAssumptions("Subject to satisfactory AACI appraisal, CSA Phase I ESA, and 1.25x minimum DSCR.");
    } else {
      setFeeAmount(opp.requirement.targetBudget ?? 10_500);
      setSummary(
        `Dedicated ${opp.project.region} senior team ready to mobilize within 48 hours for ${opp.requirement.title}. Pre-approved on all major Canadian Schedule I and CMHC lender panels.`
      );
      setAssumptions("Assumes timely access to dataroom documents and site walkthrough coordination.");
    }
  }

  async function handleSubmitBid(e: React.FormEvent) {
    e.preventDefault();
    if (!biddingOpp || !provider) return;
    setSubmittingBid(true);
    try {
      const isLender = biddingOpp.requirement.category === "LENDER";
      const payload = isLender
        ? {
            requirementId: biddingOpp.requirement.id,
            providerId: provider.id,
            summary,
            leadContact: provider.contactName,
            turnaroundDays: Number(turnaroundDays),
            loanAmount: Number(loanAmount),
            ltvPercent: Number(ltvPercent),
            interestRate: Number(interestRate),
            rateType,
            rateSpread,
            termYears: Number(termYears),
            amortizationYears: Number(amortizationYears),
            originationFeePct: Number(originationFeePct),
            recourse,
            prepayment,
            assumptions,
          }
        : {
            requirementId: biddingOpp.requirement.id,
            providerId: provider.id,
            summary,
            leadContact: provider.contactName,
            turnaroundDays: Number(turnaroundDays),
            feeAmount: Number(feeAmount),
            feeType,
            retainerAmount: Number(retainerAmount),
            deliverables: deliverablesText
              .split("\n")
              .map((l) => l.trim())
              .filter(Boolean),
            assumptions,
          };

      const res = await fetch("/api/bids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const projId = biddingOpp.project.id;
        const projName = biddingOpp.project.name;
        setBiddingOpp(null);
        setBidSuccess({ projectId: projId, projectName: projName });
        await loadProvider(provider.id);
      }
    } finally {
      setSubmittingBid(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!provider) return;
    setSavingProfile(true);
    setProfileSaved(false);
    try {
      const res = await fetch(`/api/providers/${provider.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tagline: editTagline,
          availability: editAvailability,
          minDealSize: Number(editMinSize),
          maxDealSize: Number(editMaxSize),
          typicalTurnaroundDays: Number(editTurnaround),
          typicalFeeRange: editFeeRange,
          regionsServed: editRegions,
          assetClasses: editAssets,
          credentials: editCreds
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (res.ok) {
        setProfileSaved(true);
        await loadProvider(provider.id);
      }
    } finally {
      setSavingProfile(false);
    }
  }

  const toggleVal = (list: string[], val: string, setter: (v: string[]) => void) => {
    setter(list.includes(val) ? list.filter((i) => i !== val) : [...list, val]);
  };

  const dealTypeMap = Object.fromEntries(DEAL_TYPES.map((d) => [d.value, d.shortLabel]));
  const propCategoryMap = Object.fromEntries(
    PROPERTY_ENTRY_TYPES.map((p) => [p.value, p.label])
  );

  const filteredOpportunities =
    projectTypeFilter === "ALL"
      ? opportunities
      : opportunities.filter((o) => o.project.propertyCategory === projectTypeFilter);

  const primaryServiceMeta = provider
    ? SERVICE_CATEGORIES[provider.category as ServiceCategory]
    : null;
  const secondaryServices = provider ? parseJsonArray(provider.secondaryCategories) : [];
  const providerRegions = provider ? parseJsonArray(provider.regionsServed) : [];
  const providerCreds = provider ? parseJsonArray(provider.credentials) : [];

  async function handleRequestInfoFromOwner(projectId: string, category: string) {
    if (!provider || !reqDocTitle.trim()) return;
    setSendingInfoReq(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docType: category === "LENDER" ? "RENT_ROLL_T12" : "SITE_PLANS_SURVEY",
          title: reqDocTitle.trim(),
          status: "REQUESTED",
          summaryData:
            reqDocNotes.trim() ||
            `Requested by ${provider.name} (${provider.contactName}) to finalize underwriting / proposal.`,
          relevantCategories: [category],
          shareWithInvited: true,
          uploadedBy: `${provider.contactName} (${provider.name})`,
        }),
      });
      if (res.ok) {
        setRequestingProjectId(null);
        setReqDocTitle("");
        setReqDocNotes("");
        await loadProvider(provider.id);
      }
    } finally {
      setSendingInfoReq(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Provider Portal Header & Firm Persona Switcher */}
      <section className="arch-card rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-pine">
            Service Provider Flow · Canada
          </p>
          <h1 className="font-editorial text-3xl text-ink">
            {provider?.name ?? "Select a Provider Firm"}
          </h1>
          {provider && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
              <CategoryTag category={provider.category} />
              <StatusBadge status={provider.availability} />
              <span>
                {provider.contactName} ({provider.contactTitle}) · {provider.hqCity},{" "}
                {provider.hqRegion}
              </span>
            </div>
          )}
        </div>

        <div className="w-full lg:w-80 space-y-1">
          <label
            htmlFor="provider-firm-switcher"
            className="block text-[11px] font-mono uppercase tracking-wider text-ink-muted"
          >
            Act As Canadian Service Provider
          </label>
          <select
            id="provider-firm-switcher"
            value={selectedProviderId}
            onChange={(e) => setSelectedProviderId(e.target.value)}
            className="w-full px-3 py-2.5 text-sm font-medium rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
          >
            {allProviders.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.hqRegion})
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Two-Sided Provider Profile: Services You Provide <-> Project Types Matching Your Services */}
      {provider && (
        <section
          aria-label="Services provided and matching project types"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5"
        >
          {/* Left: Services You Provide */}
          <div className="lg:col-span-5 arch-card rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-pine font-medium">
                  Services Your Firm Provides
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab("profile")}
                  className="text-xs font-medium text-pine hover:underline"
                >
                  Edit Services & Appetite
                </button>
              </div>

              <div>
                <h2 className="text-base font-semibold text-ink">
                  {primaryServiceMeta?.label ?? provider.category}
                </h2>
                <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                  {primaryServiceMeta?.description ?? provider.tagline}
                </p>
              </div>

              {secondaryServices.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-ink-muted text-[11px]">Also covers:</span>
                  {secondaryServices.map((sc) => (
                    <CategoryTag key={sc} category={sc} />
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-hairline text-xs">
                <div>
                  <span className="text-[11px] text-ink-muted block">Deal Size Appetite</span>
                  <span className="font-mono font-semibold text-ink">
                    {formatCurrency(provider.minDealSize, "CAD", true)} –{" "}
                    {formatCurrency(provider.maxDealSize, "CAD", true)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-ink-muted block">Provinces Covered</span>
                  <span className="font-medium text-ink">
                    {providerRegions.includes("ALL_CA")
                      ? "National Canada"
                      : providerRegions.join(", ")}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-ink-muted block">Indicative Pricing</span>
                  <span className="font-mono text-ink">{provider.typicalFeeRange}</span>
                </div>
                <div>
                  <span className="text-[11px] text-ink-muted block">Typical Turnaround</span>
                  <span className="font-mono text-ink">
                    ~{provider.typicalTurnaroundDays} days
                  </span>
                </div>
              </div>
            </div>

            {providerCreds.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-hairline">
                {providerCreds.map((c) => (
                  <span
                    key={c}
                    className="px-2 py-0.5 rounded text-[11px] bg-canvas border border-hairline text-ink-secondary"
                  >
                    {c}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Right: Project Types That Match Your Services */}
          <div className="lg:col-span-7 arch-card rounded-xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-brass font-medium">
                  Project Types Matching Your Services
                </span>
                <h2 className="text-base font-semibold text-ink mt-0.5">
                  Canadian project profiles that require{" "}
                  {primaryServiceMeta?.shortLabel ?? provider.category}
                </h2>
              </div>
              {projectTypeFilter !== "ALL" && (
                <button
                  type="button"
                  onClick={() => setProjectTypeFilter("ALL")}
                  className="text-xs font-medium text-pine hover:underline shrink-0"
                >
                  Show all ({opportunities.length})
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {matchingProjectTypes.map((pt) => {
                const liveCount = opportunities.filter(
                  (o) => o.project.propertyCategory === pt.propertyCategory
                ).length;
                const active = projectTypeFilter === pt.propertyCategory;
                return (
                  <button
                    key={pt.propertyCategory}
                    type="button"
                    onClick={() => {
                      setActiveTab("rfps");
                      setProjectTypeFilter(active ? "ALL" : pt.propertyCategory);
                    }}
                    className={`text-left p-3.5 rounded-lg border transition-all space-y-1.5 ${
                      active
                        ? "border-pine bg-pine-soft/60 ring-1 ring-pine"
                        : "border-hairline bg-canvas/60 hover:border-border-strong"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">{pt.label}</span>
                      <span
                        className={`font-mono text-[11px] px-2 py-0.5 rounded shrink-0 ${
                          liveCount > 0
                            ? "bg-pine text-white"
                            : "bg-subtle text-ink-muted"
                        }`}
                      >
                        {liveCount} live
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-secondary leading-snug">
                      {pt.whyNeeded}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Portal Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-hairline pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("rfps")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "rfps"
              ? "bg-pine text-white shadow-xs"
              : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
          }`}
        >
          <Briefcase className="w-4 h-4" />
          Matching Ongoing Projects & RFPs
          <span
            className={`font-mono text-xs px-1.5 py-0.5 rounded ${
              activeTab === "rfps" ? "bg-white/20 text-white" : "bg-subtle text-ink-secondary"
            }`}
          >
            {filteredOpportunities.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("bids")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "bids"
              ? "bg-pine text-white shadow-xs"
              : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
          }`}
        >
          <FileText className="w-4 h-4" />
          Submitted Bids & Awards
          <span
            className={`font-mono text-xs px-1.5 py-0.5 rounded ${
              activeTab === "bids" ? "bg-white/20 text-white" : "bg-subtle text-ink-secondary"
            }`}
          >
            {provider?.bids.length ?? 0}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "profile"
              ? "bg-pine text-white shadow-xs"
              : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
          }`}
        >
          <Sliders className="w-4 h-4" />
          Edit Services, Appetite & Credentials
        </button>
      </div>

      {bidSuccess && (
        <div className="p-4 rounded-lg bg-pine-soft border border-[#c3dad2] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-pine">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Proposal submitted for <strong>{bidSuccess.projectName}</strong>! It is now live in the
              Sponsor&apos;s Side-by-Side Bid Comparison Matrix.
            </span>
          </div>
          <Link
            href={`/projects/${bidSuccess.projectId}?tab=bids`}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-pine text-white text-xs font-semibold hover:bg-pine-hover shrink-0"
          >
            View in Sponsor Bid Matrix
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-ink-muted">Loading provider workspace...</div>
      ) : activeTab === "rfps" ? (
        <div className="space-y-4">
          {filteredOpportunities.length === 0 ? (
            <div className="arch-card rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-ink">
                No ongoing projects currently match this filter
              </p>
              <p className="text-xs text-ink-secondary">
                {projectTypeFilter !== "ALL"
                  ? "Click 'Show all' above to see all matching Canadian projects."
                  : "Switch to another firm above (such as Apex Valuation, Harbourline Architects, or Meridian Commercial Debt) or enter a new project."}
              </p>
            </div>
          ) : (
            filteredOpportunities.map((opp) => {
              const isComposing = biddingOpp?.requirement.id === opp.requirement.id;
              const isLender = opp.requirement.category === "LENDER";
              const fsr =
                opp.project.lotAreaSqFt && opp.project.lotAreaSqFt > 0
                  ? (opp.project.squareFeet / opp.project.lotAreaSqFt).toFixed(1)
                  : null;

              return (
                <article key={opp.requirement.id} className="arch-card rounded-xl overflow-hidden">
                  <div className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <MatchScorePill score={opp.matchScore} />
                        {opp.invitation ? (
                          <StatusBadge status={opp.invitation.status} />
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-subtle text-ink-secondary border border-hairline">
                            Matched Ongoing Project
                          </span>
                        )}
                        {opp.project.propertyCategory && (
                          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-pine-soft/70 text-pine">
                            {propCategoryMap[opp.project.propertyCategory] ??
                              opp.project.propertyCategory}
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-ink-muted">
                          {opp.project.code}
                        </span>
                      </div>

                      <div>
                        <h2 className="text-base font-semibold text-ink">
                          {opp.requirement.title}
                        </h2>
                        <p className="text-xs text-ink-secondary mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="font-medium text-ink">{opp.project.name}</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-ink-muted" />
                            {opp.project.city}, {opp.project.region}
                          </span>
                          <span>{dealTypeMap[opp.project.dealType] ?? opp.project.dealType}</span>
                          <span className="font-mono">
                            {formatCurrency(opp.project.purchasePrice, "CAD", true)}
                            {opp.project.loanAmount > 0
                              ? ` · ${formatCurrency(opp.project.loanAmount, "CAD", true)} debt`
                              : ""}
                          </span>
                          <span>Target Close: {formatDate(opp.project.targetCloseDate)}</span>
                        </p>
                        {/* Project Building & Verified Operating Stats Line */}
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-ink-muted">
                          <span>
                            {opp.project.squareFeet.toLocaleString("en-CA")} SF GFA
                            {opp.project.storeys ? ` · ${opp.project.storeys}F` : ""}
                            {opp.project.units ? ` · ${opp.project.units}u` : ""}
                            {fsr ? ` · ${fsr}x FSR` : ""}
                          </span>
                          {opp.project.zoningCode && <span>· {opp.project.zoningCode}</span>}
                          {opp.project.inPlaceNoi && (
                            <span className="text-ink font-medium">
                              · NOI: {formatCurrency(opp.project.inPlaceNoi, "CAD", true)}
                              {opp.project.purchasePrice > 0
                                ? ` (${((opp.project.inPlaceNoi / opp.project.purchasePrice) * 100).toFixed(2)}% cap)`
                                : ""}
                            </span>
                          )}
                          {opp.project.occupancyPct !== null &&
                            opp.project.occupancyPct !== undefined && (
                              <span className="text-ink font-medium">
                                · {opp.project.occupancyPct.toFixed(1)}% Occ
                              </span>
                            )}
                          {opp.project.statsVerifiedFromDocs && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-pine-soft text-pine font-sans font-medium text-[10px]">
                              <CheckCircle2 className="w-3 h-3" />
                              Doc-Verified Stats
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-ink-secondary leading-relaxed">
                        {opp.requirement.scopeSummary}
                      </p>

                      {opp.invitation?.message && (
                        <p className="text-xs bg-brass-soft/60 text-brass px-3 py-2 rounded-md border border-[#e4d3b3]">
                          <strong>Sponsor Note:</strong> {opp.invitation.message}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {opp.matchReasons.map((r) => (
                          <span
                            key={r}
                            className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-pine-soft/70 text-pine"
                          >
                            <Check className="w-3 h-3" />
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-end gap-2 shrink-0">
                      {opp.existingBid ? (
                        <div className="text-right space-y-1.5">
                          <StatusBadge status={opp.existingBid.status} />
                          <p className="text-xs font-mono text-ink">
                            {isLender
                              ? `${opp.existingBid.interestRate?.toFixed(2)}% · ${formatCurrency(opp.existingBid.loanAmount, "CAD", true)}`
                              : formatCurrency(opp.existingBid.feeAmount, "CAD")}
                          </p>
                          <Link
                            href={`/projects/${opp.project.id}?tab=bids`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-pine hover:underline"
                          >
                            View in Deal Room
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            isComposing ? setBiddingOpp(null) : openBidComposer(opp)
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {isComposing
                            ? "Close Form"
                            : isLender
                              ? "Submit Term Sheet"
                              : "Submit Fee Proposal"}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Discipline-Filtered Relevant Information Package from Project Owner */}
                  {(() => {
                    const docs = opp.relevantDocuments ?? [];
                    const readyDocs = docs.filter((d) => d.status !== "REQUESTED").length;
                    const isDocsExpanded = expandedDocsReqId === opp.requirement.id;
                    const disciplineLabel =
                      SERVICE_CATEGORIES[opp.requirement.category as ServiceCategory]?.shortLabel ??
                      opp.requirement.category;

                    return (
                      <div className="border-t border-hairline bg-canvas/55">
                        <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedDocsReqId(isDocsExpanded ? null : opp.requirement.id)
                            }
                            className="inline-flex items-center gap-2 text-xs font-semibold text-ink hover:text-pine transition-colors"
                          >
                            <FolderOpen className="w-4 h-4 text-pine" />
                            <span>
                              Relevant {disciplineLabel} Information Package ({readyDocs} of{" "}
                              {docs.length} ready)
                            </span>
                            {isDocsExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-ink-muted" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-ink-muted" />
                            )}
                          </button>

                          <div className="flex items-center gap-3">
                            {!isDocsExpanded && docs.length > 0 && (
                              <span className="hidden md:inline text-[11px] text-ink-muted truncate max-w-md">
                                Includes:{" "}
                                {docs
                                  .slice(0, 3)
                                  .map(
                                    (d) =>
                                      DOCUMENT_TYPE_MAP[d.docType as DocumentType]?.shortLabel ??
                                      d.title
                                  )
                                  .join(" · ")}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedDocsReqId(opp.requirement.id);
                                setRequestingProjectId(
                                  requestingProjectId === opp.requirement.id
                                    ? null
                                    : opp.requirement.id
                                );
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded border border-hairline bg-surface text-ink-secondary hover:text-pine hover:border-pine transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              Request Info from Owner
                            </button>
                          </div>
                        </div>

                        {isDocsExpanded && (
                          <div className="px-5 pb-4 space-y-2.5">
                            {requestingProjectId === opp.requirement.id && (
                              <div className="p-3.5 rounded-lg bg-surface border border-pine/40 space-y-2.5">
                                <p className="text-xs font-semibold text-ink">
                                  Request Specific Information from {opp.project.sponsorName}
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <input
                                    placeholder="Requested item (e.g., 2nd Guarantor Net Worth Statement)"
                                    value={reqDocTitle}
                                    onChange={(e) => setReqDocTitle(e.target.value)}
                                    className="px-3 py-1.5 text-xs rounded-md border border-hairline bg-canvas text-ink"
                                  />
                                  <input
                                    placeholder="Details / why needed for underwriting (optional)"
                                    value={reqDocNotes}
                                    onChange={(e) => setReqDocNotes(e.target.value)}
                                    className="px-3 py-1.5 text-xs rounded-md border border-hairline bg-canvas text-ink"
                                  />
                                </div>
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setRequestingProjectId(null)}
                                    className="px-2.5 py-1 text-xs text-ink-secondary"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={sendingInfoReq || !reqDocTitle.trim()}
                                    onClick={() =>
                                      handleRequestInfoFromOwner(
                                        opp.project.id,
                                        opp.requirement.category
                                      )
                                    }
                                    className="px-3 py-1 rounded text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
                                  >
                                    {sendingInfoReq ? "Sending..." : "Send Info Request"}
                                  </button>
                                </div>
                              </div>
                            )}

                            {docs.length === 0 ? (
                              <p className="text-xs text-ink-muted py-1">
                                No project documents shared for {disciplineLabel} yet. Use &ldquo;Request Info from Owner&rdquo; above to request underwriting items.
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                {docs.map((doc) => {
                                  const typeMeta = DOCUMENT_TYPE_MAP[doc.docType as DocumentType];
                                  return (
                                    <div
                                      key={doc.id}
                                      className="p-3.5 rounded-lg bg-surface border border-hairline space-y-1.5"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[10px] font-mono uppercase tracking-wider text-pine font-medium">
                                          {typeMeta?.shortLabel ?? doc.docType}
                                        </span>
                                        <StatusBadge status={doc.status} />
                                      </div>
                                      <p className="text-xs font-semibold text-ink">{doc.title}</p>
                                      <p className="text-[11px] text-ink-secondary leading-relaxed">
                                        {doc.summaryData}
                                      </p>
                                      {doc.fileName && (
                                        <div className="pt-1">
                                          {doc.fileUrl ? (
                                            <a
                                              href={doc.fileUrl}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-pine-soft text-pine hover:underline"
                                            >
                                              <Download className="w-3 h-3" />
                                              {doc.fileName}
                                            </a>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-canvas border border-hairline text-ink-secondary">
                                              <FileText className="w-3 h-3 text-pine" />
                                              {doc.fileName}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Inline Structured Bid Submission Form */}
                  {isComposing && (
                    <form
                      onSubmit={handleSubmitBid}
                      className="p-5 border-t border-hairline bg-canvas/70 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-ink">
                          {isLender
                            ? "Submit Structured Canadian Financing Term Sheet"
                            : "Submit Structured Canadian Service Proposal"}
                        </h3>
                        <span className="text-xs font-mono text-ink-muted">
                          Lead: {provider?.contactName}
                        </span>
                      </div>

                      {isLender ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Loan Amount (CAD)
                            </label>
                            <input
                              type="number"
                              required
                              value={loanAmount}
                              onChange={(e) => setLoanAmount(Number(e.target.value))}
                              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              LTV / LTC (%)
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              required
                              value={ltvPercent}
                              onChange={(e) => setLtvPercent(Number(e.target.value))}
                              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              All-In Indicative Rate (%)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              required
                              value={interestRate}
                              onChange={(e) => setInterestRate(Number(e.target.value))}
                              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Rate Structure
                            </label>
                            <select
                              value={rateType}
                              onChange={(e) => setRateType(e.target.value)}
                              className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                            >
                              <option value="FIXED">Fixed</option>
                              <option value="FLOATING">Floating</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Benchmark & Spread
                            </label>
                            <input
                              required
                              value={rateSpread}
                              onChange={(e) => setRateSpread(e.target.value)}
                              placeholder="e.g., 5Y CMB + 95 bps or CORRA + 210 bps"
                              className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Term (Years)
                            </label>
                            <input
                              type="number"
                              required
                              value={termYears}
                              onChange={(e) => setTermYears(Number(e.target.value))}
                              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Amortization (Years, 0 = IO)
                            </label>
                            <input
                              type="number"
                              required
                              value={amortizationYears}
                              onChange={(e) => setAmortizationYears(Number(e.target.value))}
                              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Origination Fee (%)
                            </label>
                            <input
                              type="number"
                              step="0.05"
                              required
                              value={originationFeePct}
                              onChange={(e) => setOriginationFeePct(Number(e.target.value))}
                              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Recourse
                            </label>
                            <select
                              value={recourse}
                              onChange={(e) => setRecourse(e.target.value)}
                              className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                            >
                              <option value="NON_RECOURSE">Non-Recourse</option>
                              <option value="PARTIAL_RECOURSE">Partial Recourse</option>
                              <option value="FULL_RECOURSE">Full Recourse</option>
                            </select>
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Prepayment Terms
                            </label>
                            <input
                              value={prepayment}
                              onChange={(e) => setPrepayment(e.target.value)}
                              className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Est. Days to Close
                            </label>
                            <input
                              type="number"
                              required
                              value={turnaroundDays}
                              onChange={(e) => setTurnaroundDays(Number(e.target.value))}
                              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Quoted Fee (CAD)
                            </label>
                            <input
                              type="number"
                              required
                              value={feeAmount}
                              onChange={(e) => setFeeAmount(Number(e.target.value))}
                              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Fee Structure
                            </label>
                            <select
                              value={feeType}
                              onChange={(e) => setFeeType(e.target.value)}
                              className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                            >
                              <option value="FIXED">Fixed Fee</option>
                              <option value="CAPPED_HOURLY">Capped Hourly</option>
                              <option value="RETAINER_PLUS_SUCCESS">Milestone Based</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Upfront Retainer (CAD)
                            </label>
                            <input
                              type="number"
                              value={retainerAmount}
                              onChange={(e) => setRetainerAmount(Number(e.target.value))}
                              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Turnaround (Days)
                            </label>
                            <input
                              type="number"
                              required
                              value={turnaroundDays}
                              onChange={(e) => setTurnaroundDays(Number(e.target.value))}
                              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                              Included Deliverables (one per line)
                            </label>
                            <textarea
                              rows={3}
                              value={deliverablesText}
                              onChange={(e) => setDeliverablesText(e.target.value)}
                              className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                            />
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                            Executive Pitch & Execution Approach
                          </label>
                          <textarea
                            required
                            rows={2}
                            value={summary}
                            onChange={(e) => setSummary(e.target.value)}
                            className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                            Key Conditions & Assumptions
                          </label>
                          <textarea
                            rows={2}
                            value={assumptions}
                            onChange={(e) => setAssumptions(e.target.value)}
                            className="w-full px-3 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setBiddingOpp(null)}
                          className="px-3 py-2 text-xs text-ink-secondary"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={submittingBid}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {submittingBid ? "Submitting..." : "Submit Proposal to Sponsor"}
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })
          )}
        </div>
      ) : activeTab === "bids" ? (
        <div className="arch-card rounded-xl overflow-hidden">
          {!provider || provider.bids.length === 0 ? (
            <div className="p-10 text-center text-sm text-ink-secondary">
              This firm hasn&apos;t submitted any bids yet. Select an open RFP on the first tab to submit a proposal.
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {provider.bids.map((bid) => (
                <div
                  key={bid.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={bid.status} />
                      <CategoryTag category={bid.requirement.category} />
                      <span className="font-mono text-xs text-ink-muted">
                        {bid.requirement.project.code}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-ink">
                      {bid.requirement.title} — {bid.requirement.project.name}
                    </p>
                    <p className="text-xs text-ink-secondary">
                      {bid.requirement.project.city}, {bid.requirement.project.region} ·{" "}
                      {bid.summary}
                    </p>
                  </div>
                  <div className="flex sm:flex-col items-end gap-1.5 shrink-0">
                    <p className="font-mono text-sm font-semibold text-ink">
                      {bid.requirement.category === "LENDER"
                        ? `${bid.interestRate?.toFixed(2)}% · ${formatCurrency(bid.loanAmount, "CAD", true)}`
                        : formatCurrency(bid.feeAmount, "CAD")}
                    </p>
                    <Link
                      href={`/projects/${bid.requirement.project.id}?tab=bids`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-pine hover:underline"
                    >
                      Open Deal Room
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Deal Appetite & Profile Editor */
        <form onSubmit={handleSaveProfile} className="arch-card rounded-xl p-6 space-y-5 max-w-3xl">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Edit Deal Appetite, Provincial Coverage & Credentials
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Changes immediately recalculate your firm&apos;s 0–100 match scores across every active Canadian deal room.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-secondary mb-1">Tagline</label>
              <input
                value={editTagline}
                onChange={(e) => setEditTagline(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Current Bandwidth / Availability
              </label>
              <select
                value={editAvailability}
                onChange={(e) => setEditAvailability(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
              >
                <option value="AVAILABLE">Available (Accepting RFPs)</option>
                <option value="LIMITED">Limited Capacity</option>
                <option value="AT_CAPACITY">At Capacity</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Typical Turnaround (Days)
              </label>
              <input
                type="number"
                value={editTurnaround}
                onChange={(e) => setEditTurnaround(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Minimum Deal Size (CAD)
              </label>
              <input
                type="number"
                step={500000}
                value={editMinSize}
                onChange={(e) => setEditMinSize(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Maximum Deal Size (CAD)
              </label>
              <input
                type="number"
                step={1000000}
                value={editMaxSize}
                onChange={(e) => setEditMaxSize(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Indicative Fee / Pricing Band
              </label>
              <input
                value={editFeeRange}
                onChange={(e) => setEditFeeRange(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Designations & Lender Panels (comma-separated)
              </label>
              <input
                value={editCreds}
                onChange={(e) => setEditCreds(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                Canadian Provinces Covered
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CANADIAN_PROVINCES.map((p) => {
                  const active = editRegions.includes(p.code);
                  return (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => toggleVal(editRegions, p.code, setEditRegions)}
                      className={`px-2.5 py-1 rounded text-xs font-medium border ${
                        active
                          ? "bg-pine text-white border-pine"
                          : "bg-canvas text-ink-secondary border-hairline"
                      }`}
                    >
                      {p.name} ({p.code})
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => toggleVal(editRegions, "ALL_CA", setEditRegions)}
                  className={`px-2.5 py-1 rounded text-xs font-medium border ${
                    editRegions.includes("ALL_CA")
                      ? "bg-pine text-white border-pine"
                      : "bg-canvas text-ink-secondary border-hairline"
                  }`}
                >
                  National Canada (ALL_CA)
                </button>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                Target Asset Classes
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ASSET_CLASSES.map((a) => {
                  const active = editAssets.includes(a.value);
                  return (
                    <button
                      key={a.value}
                      type="button"
                      onClick={() => toggleVal(editAssets, a.value, setEditAssets)}
                      className={`px-2.5 py-1 rounded text-xs font-medium border ${
                        active
                          ? "bg-pine text-white border-pine"
                          : "bg-canvas text-ink-secondary border-hairline"
                      }`}
                    >
                      {a.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {profileSaved && (
            <div className="flex items-center gap-2 text-xs text-pine bg-pine-soft px-3 py-2 rounded-md border border-[#c3dad2]">
              <CheckCircle2 className="w-4 h-4" />
              <span>Provider appetite saved — live matching scores updated across all deals.</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
            >
              {savingProfile ? "Saving Changes..." : "Save Deal Appetite & Profile"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
