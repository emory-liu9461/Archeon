"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  EyeOff,
  Lock,
  MapPin,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Star,
  Users,
  X,
} from "lucide-react";
import {
  ASSET_CLASSES,
  CANADIAN_PROVINCES,
  DEAL_TYPES,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LIST,
  daysUntil,
  formatCurrency,
  formatDate,
  parseJsonArray,
  type ServiceCategory,
} from "@/lib/constants";
import type { PrivacyViewMetadata } from "@/lib/project-privacy";
import { CategoryTag, StatusBadge } from "@/components/ui";
import { useAuth } from "@/components/AuthProvider";
import type { SerializedProvider } from "@/components/project/types";

interface MarketplaceRequirement {
  id: string;
  category: string;
  title: string;
  priority: string;
  status: string;
  scopeSummary: string;
  targetBudget: number | null;
  dueDate: string | null;
  bids: { id: string; status: string; providerId: string }[];
  invitations: { id: string; status: string }[];
}

interface MarketplaceProject {
  id: string;
  code: string;
  name: string;
  sponsorName: string;
  sponsorContact: string;
  address?: string;
  dealType: string;
  assetClass: string;
  propertyCategory: string;
  status: string;
  city: string;
  region: string;
  purchasePrice: number;
  loanAmount: number;
  squareFeet: number;
  inPlaceNoi: number | null;
  occupancyPct: number | null;
  targetCloseDate: string;
  description: string;
  requirements: MarketplaceRequirement[];
  privacyMeta?: PrivacyViewMetadata;
}

type MarketplaceView = "providers" | "projects";

export function MarketplaceContent({ embedded = false }: { embedded?: boolean } = {}) {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const viewParam = searchParams.get("view");

  const [view, setView] = useState<MarketplaceView>(
    viewParam === "projects"
      ? "projects"
      : viewParam === "providers"
        ? "providers"
        : "providers"
  );
  const [hasSwitchedManually, setHasSwitchedManually] = useState(Boolean(viewParam));

  // Auto-select Projects view when logged in as a Service Provider (unless user explicitly switched)
  useEffect(() => {
    if (!hasSwitchedManually && user?.role === "SERVICE_PROVIDER") {
      setView("projects");
    }
  }, [user?.role, hasSwitchedManually]);

  // Data
  const [providers, setProviders] = useState<SerializedProvider[]>([]);
  const [projects, setProjects] = useState<MarketplaceProject[]>([]);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [loadingProjects, setLoadingProjects] = useState(true);

  // Shared / View-specific filters
  const [category, setCategory] = useState("ALL");
  const [region, setRegion] = useState("ALL");
  const [assetClass, setAssetClass] = useState("ALL");
  const [availabilityFilter, setAvailabilityFilter] = useState<"ALL" | "AVAILABLE">("ALL");
  const [query, setQuery] = useState("");

  // Expanded project mandates details
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);

  // Staged Information Request form state (for Blind Teaser / Redacted projects)
  const [requestingInfoProjId, setRequestingInfoProjId] = useState<string | null>(null);
  const [reqName, setReqName] = useState("");
  const [reqFirm, setReqFirm] = useState("");
  const [reqEmail, setReqEmail] = useState("");
  const [reqRole, setReqRole] = useState<string>("LENDER");
  const [reqMessage, setReqMessage] = useState("");
  const [reqNda, setReqNda] = useState(true);
  const [submittingInfoReq, setSubmittingInfoReq] = useState(false);
  const [infoReqFeedback, setInfoReqFeedback] = useState<string | null>(null);

  // Quick "Invite to Project" inline picker on Provider cards (Owner side)
  const [invitingProviderId, setInvitingProviderId] = useState<string | null>(null);
  const [inviteReqId, setInviteReqId] = useState<string>("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);

  // Onboard firm modal
  const [showOnboard, setShowOnboard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [firmName, setFirmName] = useState("");
  const [firmCategory, setFirmCategory] = useState("APPRAISER");
  const [firmTagline, setFirmTagline] = useState("");
  const [firmDesc, setFirmDesc] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactTitle, setContactTitle] = useState("Managing Partner");
  const [contactEmail, setContactEmail] = useState("");
  const [hqCity, setHqCity] = useState("Toronto");
  const [hqRegion, setHqRegion] = useState("ON");
  const [selectedRegions, setSelectedRegions] = useState<string[]>(["ON", "BC"]);
  const [selectedAssets, setSelectedAssets] = useState<string[]>(["MULTIFAMILY", "INDUSTRIAL"]);
  const [minDealSize, setMinDealSize] = useState(5_000_000);
  const [maxDealSize, setMaxDealSize] = useState(100_000_000);
  const [turnaroundDays, setTurnaroundDays] = useState(14);
  const [feeRange, setFeeRange] = useState("CA$8k – CA$16k fixed");
  const [credentialsText, setCredentialsText] = useState("AACI, P.App, CMHC Panel Approved");

  const fetchProviders = useCallback(async () => {
    setLoadingProviders(true);
    try {
      const res = await fetch("/api/providers", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProviders(data.providers ?? []);
      }
    } finally {
      setLoadingProviders(false);
    }
  }, []);

  const fetchProjects = useCallback(async () => {
    setLoadingProjects(true);
    try {
      const res = await fetch("/api/projects?audience=market", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects ?? []);
      }
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    fetchProviders();
    fetchProjects();
  }, [fetchProviders, fetchProjects]);

  function openInfoRequestForm(projId: string) {
    setRequestingInfoProjId(requestingInfoProjId === projId ? null : projId);
    setReqName(user?.name || "");
    setReqFirm(user?.organizationName || "");
    setReqEmail(user?.email || "");
    setReqRole(user?.providerCategory || "LENDER");
    setReqMessage("");
    setReqNda(true);
    setInfoReqFeedback(null);
  }

  async function handleSubmitInfoRequest(e: React.FormEvent, projId: string) {
    e.preventDefault();
    if (!reqName.trim() || !reqFirm.trim()) return;
    setSubmittingInfoReq(true);
    try {
      const res = await fetch(`/api/projects/${projId}/access-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId: user?.providerId ?? null,
          requesterName: reqName.trim(),
          requesterFirm: reqFirm.trim(),
          requesterRole: reqRole,
          requesterEmail: reqEmail.trim() || null,
          message: reqMessage.trim() || null,
          ndaAccepted: reqNda,
        }),
      });
      if (res.ok) {
        setRequestingInfoProjId(null);
        setInfoReqFeedback(
          "Information request sent to the Building Owner. Once approved in their Privacy settings, project details will unlock."
        );
        await fetchProjects();
      }
    } finally {
      setSubmittingInfoReq(false);
    }
  }

  const dealTypeMap = useMemo(
    () => Object.fromEntries(DEAL_TYPES.map((d) => [d.value, d.shortLabel])),
    []
  );
  const assetClassMap = useMemo(
    () => Object.fromEntries(ASSET_CLASSES.map((a) => [a.value, a.label])),
    []
  );

  // Filtered providers (Owner side)
  const filteredProviders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return providers.filter((p) => {
      if (availabilityFilter === "AVAILABLE" && p.availability !== "AVAILABLE") return false;
      if (category !== "ALL") {
        const sec = parseJsonArray(p.secondaryCategories);
        if (p.category !== category && !sec.includes(category)) return false;
      }
      if (region !== "ALL") {
        const regions = parseJsonArray(p.regionsServed);
        if (!regions.includes(region) && !regions.includes("ALL_CA")) return false;
      }
      if (assetClass !== "ALL") {
        const assets = parseJsonArray(p.assetClasses);
        if (!assets.includes(assetClass)) return false;
      }
      if (q) {
        const hay = `${p.name} ${p.tagline} ${p.hqCity} ${p.hqRegion} ${p.credentials} ${p.typicalFeeRange}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [providers, availabilityFilter, category, region, assetClass, query]);

  // Projects that still have at least one open (non-AWARDED) service role looking for providers
  const openProjectsAll = useMemo(
    () =>
      projects
        .map((proj) => ({
          ...proj,
          openRequirements: proj.requirements.filter((r) => r.status !== "AWARDED"),
          awardedRequirements: proj.requirements.filter((r) => r.status === "AWARDED"),
        }))
        .filter((proj) => proj.openRequirements.length > 0),
    [projects]
  );

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return openProjectsAll.filter((proj) => {
      if (category !== "ALL") {
        if (!proj.openRequirements.some((r) => r.category === category)) return false;
      }
      if (region !== "ALL" && proj.region !== region) return false;
      if (assetClass !== "ALL" && proj.assetClass !== assetClass) return false;
      if (q) {
        const hay = `${proj.name} ${proj.sponsorName} ${proj.sponsorContact} ${proj.city} ${proj.region} ${proj.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [openProjectsAll, category, region, assetClass, query]);

  const availableProviderCount = providers.filter((p) => p.availability === "AVAILABLE").length;
  const totalOpenRoles = openProjectsAll.reduce((sum, p) => sum + p.openRequirements.length, 0);

  // Count per category for simple filter pills
  const providerCountByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of providers) {
      map[p.category] = (map[p.category] ?? 0) + 1;
    }
    return map;
  }, [providers]);

  const openProjectCountByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const proj of openProjectsAll) {
      const cats = new Set(proj.openRequirements.map((r) => r.category));
      cats.forEach((c) => {
        map[c] = (map[c] ?? 0) + 1;
      });
    }
    return map;
  }, [openProjectsAll]);

  const toggleItem = (list: string[], val: string, setter: (v: string[]) => void) => {
    setter(list.includes(val) ? list.filter((i) => i !== val) : [...list, val]);
  };

  async function handleQuickInvite(provider: SerializedProvider) {
    if (!inviteReqId) return;
    setSendingInvite(true);
    setInviteFeedback(null);
    try {
      const res = await fetch("/api/rfps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requirementId: inviteReqId,
          providerIds: [provider.id],
          message: `Invited directly from the Archeon Marketplace.`,
        }),
      });
      if (res.ok) {
        setInvitingProviderId(null);
        setInviteReqId("");
        setInviteFeedback(`Invited ${provider.name} to submit a proposal.`);
        await fetchProjects();
      }
    } finally {
      setSendingInvite(false);
    }
  }

  async function handleOnboardSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (selectedRegions.length === 0 || selectedAssets.length === 0) {
      setFormError("Select at least one Canadian province and one asset class.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: firmName,
          category: firmCategory,
          tagline: firmTagline,
          description: firmDesc,
          contactName,
          contactTitle,
          contactEmail,
          hqCity,
          hqRegion,
          regionsServed: selectedRegions,
          assetClasses: selectedAssets,
          dealTypes: DEAL_TYPES.map((d) => d.value),
          minDealSize: Number(minDealSize),
          maxDealSize: Number(maxDealSize),
          typicalTurnaroundDays: Number(turnaroundDays),
          typicalFeeRange: feeRange,
          credentials: credentialsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Please complete all required firm details.");
        setSaving(false);
        return;
      }
      setShowOnboard(false);
      setFirmName("");
      setFirmTagline("");
      setFirmDesc("");
      setContactName("");
      setContactEmail("");
      await fetchProviders();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={
        embedded
          ? "space-y-6"
          : "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6"
      }
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div className="space-y-1.5">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-pine font-medium">
            Two-Sided Canadian CRE Marketplace
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink">
            {view === "providers"
              ? "Available Service Providers"
              : "Owner Projects Looking for Providers"}
          </h1>
          <p className="text-sm text-ink-secondary max-w-2xl">
            {view === "providers"
              ? "See every vetted Canadian lender, lawyer, appraiser, planner, architect, and consultant available on Archeon and invite them directly to your project."
              : "Scan active Canadian property owners and ongoing projects currently seeking lenders, appraisers, legal counsel, planners, engineers, and closing specialists."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {view === "providers" ? (
            <button
              type="button"
              id="open-onboard-firm-btn"
              onClick={() => setShowOnboard(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium bg-pine text-white hover:bg-pine-hover transition-colors"
            >
              <Plus className="w-4 h-4" />
              List Your Firm
            </button>
          ) : (
            <Link
              href="/projects/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium bg-pine text-white hover:bg-pine-hover transition-colors"
            >
              <Plus className="w-4 h-4" />
              Post a Project
            </Link>
          )}
        </div>
      </div>

      {/* Two-Sided Marketplace Mode Switcher */}
      <section
        aria-label="Marketplace view"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <button
          id="marketplace-tab-providers"
          type="button"
          onClick={() => {
            setView("providers");
            setHasSwitchedManually(true);
            setCategory("ALL");
          }}
          className={`text-left p-4 rounded-xl border transition-all flex items-center justify-between gap-4 ${
            view === "providers"
              ? "bg-pine text-white border-pine shadow-xs"
              : "bg-surface text-ink border-hairline hover:border-border-strong"
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                view === "providers" ? "bg-white/15 text-white" : "bg-pine-soft text-pine"
              }`}
            >
              <Briefcase className="w-5 h-5" />
            </span>
            <div>
              <p
                className={`text-[11px] font-mono uppercase tracking-wider ${
                  view === "providers" ? "text-white/75" : "text-ink-muted"
                }`}
              >
                For Project Owners
              </p>
              <h2 className="text-base font-semibold leading-snug">
                Available Service Providers
              </h2>
              <p
                className={`text-xs mt-0.5 ${
                  view === "providers" ? "text-white/80" : "text-ink-secondary"
                }`}
              >
                {availableProviderCount} available now · {providers.length} vetted firms across Canada
              </p>
            </div>
          </div>
          <span
            className={`font-mono text-lg font-semibold px-2.5 py-1 rounded-md shrink-0 ${
              view === "providers" ? "bg-white/15 text-white" : "bg-subtle text-ink"
            }`}
          >
            {providers.length}
          </span>
        </button>

        <button
          id="marketplace-tab-projects"
          type="button"
          onClick={() => {
            setView("projects");
            setHasSwitchedManually(true);
            setCategory("ALL");
          }}
          className={`text-left p-4 rounded-xl border transition-all flex items-center justify-between gap-4 ${
            view === "projects"
              ? "bg-pine text-white border-pine shadow-xs"
              : "bg-surface text-ink border-hairline hover:border-border-strong"
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                view === "projects" ? "bg-white/15 text-white" : "bg-brass-soft text-brass"
              }`}
            >
              <Building2 className="w-5 h-5" />
            </span>
            <div>
              <p
                className={`text-[11px] font-mono uppercase tracking-wider ${
                  view === "projects" ? "text-white/75" : "text-ink-muted"
                }`}
              >
                For Service Providers
              </p>
              <h2 className="text-base font-semibold leading-snug">
                Projects Looking for Providers
              </h2>
              <p
                className={`text-xs mt-0.5 ${
                  view === "projects" ? "text-white/80" : "text-ink-secondary"
                }`}
              >
                {openProjectsAll.length} active owner projects · {totalOpenRoles} open service roles
              </p>
            </div>
          </div>
          <span
            className={`font-mono text-lg font-semibold px-2.5 py-1 rounded-md shrink-0 ${
              view === "projects" ? "bg-white/15 text-white" : "bg-brass-soft text-brass"
            }`}
          >
            {openProjectsAll.length}
          </span>
        </button>
      </section>

      {/* Unified Search & Dropdown Filters */}
      <section className="arch-card rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              view === "providers"
                ? "Search firms, city, AACI..."
                : "Search owner, city, property..."
            }
            className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
          />
        </div>

        <select
          id="marketplace-role-filter"
          aria-label={view === "providers" ? "Filter by service provider role" : "Filter by service needed"}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
        >
          <option value="ALL">
            {view === "providers"
              ? `All Service Providers (${providers.length})`
              : `All Open Needs (${openProjectsAll.length})`}
          </option>
          {SERVICE_CATEGORY_LIST.map((cat) => {
            const count =
              view === "providers"
                ? providerCountByCategory[cat.value] ?? 0
                : openProjectCountByCategory[cat.value] ?? 0;
            if (view === "projects" && count === 0) return null;
            return (
              <option key={cat.value} value={cat.value}>
                {cat.shortLabel} ({count})
              </option>
            );
          })}
        </select>

        <select
          aria-label="Filter by Canadian province"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className="px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
        >
          <option value="ALL">All Provinces</option>
          {CANADIAN_PROVINCES.map((p) => (
            <option key={p.code} value={p.code}>
              {p.name} ({p.code})
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by asset class"
          value={assetClass}
          onChange={(e) => setAssetClass(e.target.value)}
          className="px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
        >
          <option value="ALL">All Property Types</option>
          {ASSET_CLASSES.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </select>

        {view === "providers" ? (
          <select
            aria-label="Filter by availability"
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value as "ALL" | "AVAILABLE")}
            className="px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
          >
            <option value="ALL">All Availability</option>
            <option value="AVAILABLE">Available Now</option>
          </select>
        ) : (
          <div className="flex items-center justify-between px-3 py-2 rounded-md bg-canvas border border-hairline text-xs text-ink-secondary">
            <span>Open roles:</span>
            <strong className="font-mono text-pine">
              {filteredProjects.reduce((sum, p) => sum + p.openRequirements.length, 0)}
            </strong>
          </div>
        )}
      </section>

      {inviteFeedback && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-pine-soft text-pine text-xs font-medium border border-pine/20">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{inviteFeedback}</span>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 1: AVAILABLE SERVICE PROVIDERS (FOR PROJECT OWNERS)            */}
      {/* =================================================================== */}
      {view === "providers" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>
              Showing <strong className="text-ink font-mono">{filteredProviders.length}</strong>{" "}
              service provider{filteredProviders.length === 1 ? "" : "s"}
            </span>
            {(category !== "ALL" ||
              region !== "ALL" ||
              assetClass !== "ALL" ||
              availabilityFilter !== "ALL" ||
              query) && (
              <button
                type="button"
                onClick={() => {
                  setCategory("ALL");
                  setRegion("ALL");
                  setAssetClass("ALL");
                  setAvailabilityFilter("ALL");
                  setQuery("");
                }}
                className="text-pine font-medium hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>

          {loadingProviders ? (
            <div className="py-12 text-center text-sm text-ink-muted">
              Loading available Canadian service providers...
            </div>
          ) : filteredProviders.length === 0 ? (
            <div className="arch-card rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-ink">No matching firms found</p>
              <p className="text-xs text-ink-secondary">
                Try clearing a filter or list a new Canadian service provider firm.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredProviders.map((p) => {
                const regions = parseJsonArray(p.regionsServed);
                const creds = parseJsonArray(p.credentials);
                const isInviting = invitingProviderId === p.id;

                // Matching open project mandates across the owner's projects for quick invite
                const matchingMandates = openProjectsAll.flatMap((proj) =>
                  proj.openRequirements
                    .filter((r) => {
                      const sec = parseJsonArray(p.secondaryCategories);
                      return r.category === p.category || sec.includes(r.category);
                    })
                    .map((r) => ({
                      reqId: r.id,
                      label: `${proj.name} — ${SERVICE_CATEGORIES[r.category as ServiceCategory]?.shortLabel ?? r.category}`,
                    }))
                );

                return (
                  <article
                    key={p.id}
                    className="arch-card arch-card-hover rounded-xl p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-4">
                      {/* Band 1: Provider Name, Availability & Role */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-lg font-semibold text-ink tracking-tight leading-snug">
                              {p.name}
                            </h3>
                            {p.verified && (
                              <ShieldCheck
                                className="w-4 h-4 text-pine shrink-0"
                                aria-label="Verified Canadian provider"
                              />
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {p.hqCity}, {p.hqRegion}
                            </span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 font-mono text-ink">
                              <Star className="w-3 h-3 text-brass fill-brass" />
                              {p.rating.toFixed(1)}
                            </span>
                            <span>·</span>
                            <span className="font-mono">{p.completedDeals} deals</span>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <CategoryTag category={p.category} />
                          <StatusBadge status={p.availability} />
                        </div>
                      </div>

                      {/* Band 2: Highlighted Key Terms (Pricing, Turnaround, Deal Size) */}
                      <div className="grid grid-cols-3 gap-3 p-3.5 rounded-lg bg-canvas border border-hairline">
                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                            Pricing / Terms
                          </span>
                          <span className="mt-0.5 text-xs font-mono font-semibold text-ink block leading-snug">
                            {p.typicalFeeRange}
                          </span>
                        </div>

                        <div className="border-l border-hairline pl-3">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                            Turnaround
                          </span>
                          <span className="mt-0.5 text-xs font-mono font-semibold text-ink inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-pine" />~{p.typicalTurnaroundDays}d
                          </span>
                        </div>

                        <div className="border-l border-hairline pl-3">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                            Deal Size
                          </span>
                          <span className="mt-0.5 text-xs font-mono font-semibold text-ink block tabular-nums">
                            {formatCurrency(p.minDealSize, "CAD", true)}–
                            {formatCurrency(p.maxDealSize, "CAD", true)}
                          </span>
                        </div>
                      </div>

                      {/* Band 3: Coverage & Credential Tags */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-pine-soft/75 text-pine">
                          {regions.includes("ALL_CA")
                            ? "All Canada"
                            : regions.slice(0, 4).join(", ")}
                        </span>
                        {creds.slice(0, 2).map((c) => (
                          <span
                            key={c}
                            className="text-[11px] px-2.5 py-0.5 rounded-full bg-subtle text-ink-secondary"
                          >
                            {c}
                          </span>
                        ))}
                      </div>

                      {/* Quick Invite Picker */}
                      {isInviting && (
                        <div className="p-3 rounded-lg bg-canvas border border-pine/30 space-y-2">
                          <p className="text-xs font-semibold text-ink">
                            Invite {p.name} to a Project
                          </p>
                          {matchingMandates.length === 0 ? (
                            <p className="text-xs text-ink-muted">
                              No open mandates matching {SERVICE_CATEGORIES[p.category as ServiceCategory]?.shortLabel ?? p.category} yet.
                            </p>
                          ) : (
                            <div className="flex flex-col sm:flex-row gap-2">
                              <select
                                value={inviteReqId}
                                onChange={(e) => setInviteReqId(e.target.value)}
                                className="flex-1 px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                              >
                                <option value="">Select open project mandate...</option>
                                {matchingMandates.map((m) => (
                                  <option key={m.reqId} value={m.reqId}>
                                    {m.label}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={!inviteReqId || sendingInvite}
                                onClick={() => handleQuickInvite(p)}
                                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
                              >
                                <Send className="w-3 h-3" />
                                {sendingInvite ? "Sending..." : "Send RFP"}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-hairline text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setInvitingProviderId(isInviting ? null : p.id);
                          setInviteReqId(matchingMandates[0]?.reqId ?? "");
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold bg-pine-soft text-pine hover:bg-[#dcebe6] transition-colors"
                      >
                        <Send className="w-3 h-3" />
                        {isInviting ? "Close" : "Invite to Project"}
                      </button>

                      <Link
                        href={`/provider?id=${p.id}`}
                        className="inline-flex items-center gap-1 font-semibold text-ink-secondary hover:text-pine shrink-0"
                      >
                        Open in Portal
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* =================================================================== */
        /* VIEW 2: OPEN OWNER PROJECTS LOOKING FOR SERVICE PROVIDERS           */
        /* =================================================================== */
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>
              Showing <strong className="text-ink font-mono">{filteredProjects.length}</strong>{" "}
              active owner project{filteredProjects.length === 1 ? "" : "s"} seeking service providers
            </span>
            {(category !== "ALL" || region !== "ALL" || assetClass !== "ALL" || query) && (
              <button
                type="button"
                onClick={() => {
                  setCategory("ALL");
                  setRegion("ALL");
                  setAssetClass("ALL");
                  setQuery("");
                }}
                className="text-pine font-medium hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>

          {infoReqFeedback && (
            <div className="flex items-center justify-between gap-2 text-xs text-pine bg-pine-soft px-4 py-2.5 rounded-lg border border-[#c3dad2]">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {infoReqFeedback}
              </span>
              <button
                type="button"
                onClick={() => setInfoReqFeedback(null)}
                className="text-pine hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {loadingProjects ? (
            <div className="py-12 text-center text-sm text-ink-muted">
              Loading active Canadian owner projects...
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="arch-card rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-ink">
                No open owner projects match these filters
              </p>
              <p className="text-xs text-ink-secondary">
                Try switching to &ldquo;All Open Needs&rdquo; or clearing the province filter.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredProjects.map((proj) => {
                const daysLeft = daysUntil(proj.targetCloseDate);
                const isExpanded = expandedProjectId === proj.id;
                const pm = proj.privacyMeta;
                const vis = pm?.visibleFields ?? {
                  ownerName: true,
                  projectName: true,
                  address: true,
                  detailedStats: true,
                  operatingFinancials: true,
                };
                const isRestricted =
                  !vis.ownerName || !vis.projectName || !vis.address || !vis.detailedStats;
                const isRequestingThis = requestingInfoProjId === proj.id;
                const ltv =
                  vis.detailedStats && proj.purchasePrice > 0 && proj.loanAmount > 0
                    ? Math.round((proj.loanAmount / proj.purchasePrice) * 100)
                    : 0;

                return (
                  <article
                    key={proj.id}
                    className="arch-card arch-card-hover rounded-xl p-5 space-y-4"
                  >
                    {/* Band 1: Privacy Tier + Project Owner + Project Title + CTA */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {pm?.accessTier === "ENGAGED" ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-pine text-white">
                              <ShieldCheck className="w-3 h-3" />
                              Engaged · Full Data
                            </span>
                          ) : pm?.accessTier === "INFO_APPROVED" ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-pine-soft text-pine">
                              <CheckCircle2 className="w-3 h-3" />
                              Info Unlocked
                            </span>
                          ) : pm?.requestStatus === "PENDING" ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-brass-soft text-brass border border-[#e4d3b3]">
                              <Clock className="w-3 h-3" />
                              Info Request Pending
                            </span>
                          ) : isRestricted ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-subtle text-ink-secondary border border-hairline">
                              <EyeOff className="w-3 h-3 text-pine" />
                              {!vis.projectName ? "Blind Market Teaser" : "Summary Listing"}
                            </span>
                          ) : null}

                          {vis.ownerName ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-pine-soft text-pine">
                              <Users className="w-3 h-3" />
                              Owner: {proj.sponsorName}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-canvas border border-hairline text-ink-muted">
                              <Lock className="w-3 h-3" />
                              Owner Confidential
                            </span>
                          )}
                          <StatusBadge status={proj.status} />
                        </div>

                        <h3 className="text-xl font-semibold text-ink tracking-tight leading-snug">
                          {proj.name}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-secondary">
                          <span className="inline-flex items-center gap-1 text-ink-muted">
                            <MapPin className="w-3.5 h-3.5" />
                            {vis.address && proj.address
                              ? `${proj.address}, ${proj.city}, ${proj.region}`
                              : `${proj.city}, ${proj.region}${!vis.address ? " (Exact address hidden)" : ""}`}
                          </span>
                          <span className="text-ink-muted">·</span>
                          <span>{assetClassMap[proj.assetClass] ?? proj.assetClass}</span>
                          <span className="text-ink-muted">·</span>
                          <span>{dealTypeMap[proj.dealType] ?? proj.dealType}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isRestricted && pm?.requestStatus !== "PENDING" && (
                          <button
                            type="button"
                            onClick={() => openInfoRequestForm(proj.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover transition-colors shadow-xs"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            {isRequestingThis ? "Close Request" : "Request Project Info"}
                          </button>
                        )}
                        {(!isRestricted || pm?.accessTier === "INFO_APPROVED" || pm?.accessTier === "ENGAGED") && (
                          <Link
                            href="/provider"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover transition-colors shadow-xs"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Submit Proposal
                          </Link>
                        )}
                        {(!isRestricted || user?.role === "PROJECT_OWNER") && (
                          <Link
                            href={`/projects/${proj.id}`}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-border-strong"
                          >
                            {user?.role === "PROJECT_OWNER" ? "Owner Workspace" : "Project Details"}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>

                    {/* Inline Request Project Info Form */}
                    {isRequestingThis && (
                      <form
                        onSubmit={(e) => handleSubmitInfoRequest(e, proj.id)}
                        className="p-4 rounded-lg bg-canvas border border-pine/40 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs font-semibold text-ink">
                              Request Expanded Project Information
                            </p>
                            <p className="text-[11px] text-ink-muted">
                              The Building Owner will review your request to unlock project name,
                              owner identity, street address, and deal statistics. Full data unlocks
                              upon engagement.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setRequestingInfoProjId(null)}
                            className="text-xs text-ink-muted hover:text-ink"
                          >
                            Close
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          <input
                            required
                            value={reqName}
                            onChange={(e) => setReqName(e.target.value)}
                            placeholder="Your full name"
                            className="px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                          />
                          <input
                            required
                            value={reqFirm}
                            onChange={(e) => setReqFirm(e.target.value)}
                            placeholder="Your firm name"
                            className="px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                          />
                          <select
                            value={reqRole}
                            onChange={(e) => setReqRole(e.target.value)}
                            className="px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                          >
                            {SERVICE_CATEGORY_LIST.map((c) => (
                              <option key={c.value} value={c.value}>
                                {c.shortLabel}
                              </option>
                            ))}
                          </select>
                          <input
                            type="email"
                            value={reqEmail}
                            onChange={(e) => setReqEmail(e.target.value)}
                            placeholder="Work email (optional)"
                            className="px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                          />
                        </div>

                        <input
                          value={reqMessage}
                          onChange={(e) => setReqMessage(e.target.value)}
                          placeholder="Brief note to the building owner (e.g. relevant Canadian track record or mandate interest)..."
                          className="w-full px-2.5 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                            <input
                              type="checkbox"
                              checked={reqNda}
                              onChange={(e) => setReqNda(e.target.checked)}
                              className="accent-pine rounded"
                            />
                            I agree to treat unlocked owner and building details as confidential.
                          </label>
                          <button
                            type="submit"
                            disabled={submittingInfoReq}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
                          >
                            <Send className="w-3 h-3" />
                            {submittingInfoReq ? "Submitting..." : "Send Info Request"}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Band 2: Highlighted Key Terms Strip (Respects Detailed Stats Privacy) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-canvas border border-hairline">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                          {vis.detailedStats ? "Project Value" : "Est. Value Band"}
                        </span>
                        <span className="mt-0.5 text-sm font-mono font-semibold text-ink block tabular-nums">
                          {vis.detailedStats
                            ? formatCurrency(proj.purchasePrice, "CAD", true)
                            : pm?.priceBand || "Confidential"}
                        </span>
                      </div>

                      <div className="sm:border-l sm:border-hairline sm:pl-3.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                          {vis.detailedStats ? "Target Debt" : "Approx. Size"}
                        </span>
                        <span className="mt-0.5 text-sm font-mono font-semibold text-ink block tabular-nums">
                          {vis.detailedStats
                            ? proj.loanAmount > 0
                              ? `${formatCurrency(proj.loanAmount, "CAD", true)} (${ltv}%)`
                              : "All-Cash"
                            : pm?.areaBand || "Confidential"}
                        </span>
                      </div>

                      <div className="sm:border-l sm:border-hairline sm:pl-3.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                          Building &amp; NOI
                        </span>
                        <span className="mt-0.5 text-xs font-mono font-semibold text-ink block">
                          {vis.detailedStats ? (
                            <>
                              {proj.squareFeet.toLocaleString("en-CA")} SF
                              {vis.operatingFinancials && proj.inPlaceNoi
                                ? ` · ${formatCurrency(proj.inPlaceNoi, "CAD", true)} NOI`
                                : !vis.operatingFinancials
                                  ? " · NOI on engagement"
                                  : ""}
                            </>
                          ) : (
                            <span className="text-ink-muted font-sans font-normal inline-flex items-center gap-1">
                              <Lock className="w-3 h-3" />
                              Shared on info approval
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="sm:border-l sm:border-hairline sm:pl-3.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                          Target Close
                        </span>
                        <span className="mt-0.5 text-sm font-semibold text-ink inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-pine" />
                          {daysLeft > 0 ? `${daysLeft}d` : formatDate(proj.targetCloseDate)}
                        </span>
                      </div>
                    </div>

                    {/* Band 3: Open Service Roles Needed + Expandable Mandate Details */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-ink-muted mr-1">
                          Looking for ({proj.openRequirements.length}):
                        </span>
                        {proj.openRequirements.map((req) => {
                          const roleName =
                            SERVICE_CATEGORIES[req.category as ServiceCategory]?.shortLabel ??
                            req.category;
                          const isHighlighted = category !== "ALL" && req.category === category;
                          return (
                            <span
                              key={req.id}
                              className={`text-xs font-medium px-2.5 py-1 rounded-full border ${
                                isHighlighted
                                  ? "bg-pine text-white border-pine"
                                  : "bg-brass-soft/80 text-brass border-[#e4d3b3]"
                              }`}
                            >
                              {roleName}
                              {req.bids.length > 0 && (
                                <span className="ml-1 opacity-75 font-mono text-[10px]">
                                  · {req.bids.length} bid{req.bids.length === 1 ? "" : "s"}
                                </span>
                              )}
                            </span>
                          );
                        })}
                        {proj.awardedRequirements.length > 0 && (
                          <span className="text-[11px] text-ink-muted ml-1">
                            ({proj.awardedRequirements.length} filled)
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedProjectId(isExpanded ? null : proj.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-pine shrink-0"
                      >
                        <span>{isExpanded ? "Hide mandates" : "View open mandates"}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    {/* Collapsible Open Mandates Detail */}
                    {isExpanded && (
                      <div className="pt-3 border-t border-hairline grid grid-cols-1 md:grid-cols-2 gap-3">
                        {proj.openRequirements.map((req) => (
                          <div
                            key={req.id}
                            className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-pine">
                                {SERVICE_CATEGORIES[req.category as ServiceCategory]?.shortLabel ??
                                  req.category}
                              </span>
                              <StatusBadge status={req.status} />
                            </div>
                            <p className="text-xs font-semibold text-ink">{req.title}</p>
                            <p className="text-[11px] text-ink-secondary leading-relaxed">
                              {req.scopeSummary}
                            </p>
                            <div className="flex items-center justify-between pt-1 text-[11px] text-ink-muted font-mono">
                              <span>
                                {req.targetBudget
                                  ? `Budget: ${formatCurrency(req.targetBudget, "CAD", false)}`
                                  : "Open quote"}
                              </span>
                              {req.dueDate && <span>Due {formatDate(req.dueDate)}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Onboard New Canadian Provider Modal */}
      {showOnboard && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-surface border border-hairline rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="p-5 border-b border-hairline flex items-center justify-between sticky top-0 bg-surface">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Onboard Canadian CRE Service Provider
                </h2>
                <p className="text-xs text-ink-secondary">
                  Newly registered firms immediately appear in the Marketplace and live project matching.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOnboard(false)}
                className="p-1.5 text-ink-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleOnboardSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Firm Name
                  </label>
                  <input
                    required
                    value={firmName}
                    onChange={(e) => setFirmName(e.target.value)}
                    placeholder="e.g., Northern Valuation Partners"
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Primary Role
                  </label>
                  <select
                    value={firmCategory}
                    onChange={(e) => setFirmCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  >
                    {SERVICE_CATEGORY_LIST.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    One-Line Positioning Tagline
                  </label>
                  <input
                    required
                    value={firmTagline}
                    onChange={(e) => setFirmTagline(e.target.value)}
                    placeholder="e.g., Fast-turnaround AACI multifamily & industrial valuations across Ontario & BC"
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Firm Description
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={firmDesc}
                    onChange={(e) => setFirmDesc(e.target.value)}
                    placeholder="Describe institutional panels, notable Canadian CRE mandates, and execution strengths..."
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Lead Contact Name
                  </label>
                  <input
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="e.g., Alex Morgan, AACI"
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="amorgan@firm.ca"
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    HQ City
                  </label>
                  <input
                    required
                    value={hqCity}
                    onChange={(e) => setHqCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    HQ Province
                  </label>
                  <select
                    value={hqRegion}
                    onChange={(e) => setHqRegion(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  >
                    {CANADIAN_PROVINCES.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Min Deal Size (CAD)
                  </label>
                  <input
                    type="number"
                    value={minDealSize}
                    onChange={(e) => setMinDealSize(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Max Deal Size (CAD)
                  </label>
                  <input
                    type="number"
                    value={maxDealSize}
                    onChange={(e) => setMaxDealSize(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Typical Turnaround (Days)
                  </label>
                  <input
                    type="number"
                    value={turnaroundDays}
                    onChange={(e) => setTurnaroundDays(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Typical Fee / Pricing Band
                  </label>
                  <input
                    required
                    value={feeRange}
                    onChange={(e) => setFeeRange(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Designations & Credentials (comma-separated)
                  </label>
                  <input
                    value={credentialsText}
                    onChange={(e) => setCredentialsText(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Provinces Served
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {CANADIAN_PROVINCES.map((p) => {
                      const active = selectedRegions.includes(p.code);
                      return (
                        <button
                          key={p.code}
                          type="button"
                          onClick={() => toggleItem(selectedRegions, p.code, setSelectedRegions)}
                          className={`px-2.5 py-1 rounded text-xs font-medium border ${
                            active
                              ? "bg-pine text-white border-pine"
                              : "bg-canvas text-ink-secondary border-hairline"
                          }`}
                        >
                          {p.code}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Target Asset Classes
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {ASSET_CLASSES.map((a) => {
                      const active = selectedAssets.includes(a.value);
                      return (
                        <button
                          key={a.value}
                          type="button"
                          onClick={() => toggleItem(selectedAssets, a.value, setSelectedAssets)}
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

              {formError && (
                <p className="text-xs text-[#a63a2b] bg-[#fbeae7] px-3 py-2 rounded border border-[#ecc4be]">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-hairline">
                <button
                  type="button"
                  onClick={() => setShowOnboard(false)}
                  className="px-4 py-2 text-xs font-medium text-ink-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
                >
                  {saving ? "Onboarding..." : "Register Canadian Firm"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MarketplacePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-sm text-ink-muted">
          Loading Canadian CRE Marketplace...
        </div>
      }
    >
      <MarketplaceContent />
    </Suspense>
  );
}
