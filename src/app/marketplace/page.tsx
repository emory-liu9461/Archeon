"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import {
  ASSET_CLASSES,
  CANADIAN_PROVINCES,
  DEAL_TYPES,
  SERVICE_CATEGORY_LIST,
  formatCurrency,
  parseJsonArray,
} from "@/lib/constants";
import { CategoryTag, StatusBadge } from "@/components/ui";
import type { SerializedProvider } from "@/components/project/types";

export default function MarketplacePage() {
  const [providers, setProviders] = useState<SerializedProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("ALL");
  const [region, setRegion] = useState("ALL");
  const [assetClass, setAssetClass] = useState("ALL");
  const [query, setQuery] = useState("");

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
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== "ALL") params.set("category", category);
      if (region !== "ALL") params.set("region", region);
      if (assetClass !== "ALL") params.set("assetClass", assetClass);
      if (query.trim()) params.set("q", query.trim());

      const res = await fetch(`/api/providers?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setProviders(data.providers);
      }
    } finally {
      setLoading(false);
    }
  }, [category, region, assetClass, query]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProviders();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchProviders]);

  const toggleItem = (list: string[], val: string, setter: (v: string[]) => void) => {
    setter(list.includes(val) ? list.filter((i) => i !== val) : [...list, val]);
  };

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div className="space-y-1.5">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-pine">
            Canadian CRE Marketplace
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink">
            Vetted Commercial Service Providers
          </h1>
          <p className="text-sm text-ink-secondary max-w-2xl">
            Browse Canadian lenders, real estate lawyers, AACI appraisers, CSA environmental engineers,
            land planners, PQS quantity surveyors, and closing specialists across all provinces.
          </p>
        </div>

        <button
          type="button"
          id="open-onboard-firm-btn"
          onClick={() => setShowOnboard(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium bg-pine text-white hover:bg-pine-hover transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Onboard Service Provider
        </button>
      </div>

      {/* Filters */}
      <section className="arch-card rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search firms, CMHC, AACI, city..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
          />
        </div>

        <select
          aria-label="Filter by service discipline"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
        >
          <option value="ALL">All 12 CRE Disciplines</option>
          {SERVICE_CATEGORY_LIST.map((cat) => (
            <option key={cat.value} value={cat.value}>
              {cat.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Canadian province"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className="px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink focus:outline-none focus:border-pine"
        >
          <option value="ALL">All Canadian Provinces</option>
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
          <option value="ALL">All Asset Classes</option>
          {ASSET_CLASSES.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </select>
      </section>

      {/* Results count */}
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span>
          Showing <strong className="text-ink font-mono">{providers.length}</strong> Canadian service
          provider firm{providers.length === 1 ? "" : "s"}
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

      {/* Providers Grid */}
      {loading ? (
        <div className="py-12 text-center text-sm text-ink-muted">
          Loading Canadian provider directory...
        </div>
      ) : providers.length === 0 ? (
        <div className="arch-card rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-ink">No matching firms found</p>
          <p className="text-xs text-ink-secondary">
            Try clearing a filter or onboard a new Canadian service provider firm.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {providers.map((p) => {
            const regions = parseJsonArray(p.regionsServed);
            const creds = parseJsonArray(p.credentials);

            return (
              <article
                key={p.id}
                className="arch-card arch-card-hover rounded-xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-4">
                  {/* Band 1: Provider Name & Location */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg font-semibold text-ink tracking-tight leading-snug">
                          {p.name}
                        </h2>
                        {p.verified && (
                          <ShieldCheck
                            className="w-4 h-4 text-pine shrink-0"
                            aria-label="Verified Canadian provider"
                          />
                        )}
                      </div>
                      <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {p.hqCity}, {p.hqRegion}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-0.5 text-ink-secondary font-medium">
                          <Star className="w-3 h-3 text-brass fill-brass" />
                          {p.rating.toFixed(1)}
                        </span>
                        <span>({p.completedDeals} deals)</span>
                      </p>
                    </div>
                    <CategoryTag category={p.category} />
                  </div>

                  {/* Band 2: Highlighted Key Terms (Price, Speed, Deal Size) */}
                  <div className="grid grid-cols-3 gap-3 p-3.5 rounded-lg bg-canvas border border-hairline">
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                        Pricing
                      </span>
                      <span className="mt-0.5 text-xs font-mono font-semibold text-ink block truncate" title={p.typicalFeeRange}>
                        {p.typicalFeeRange}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                        Speed
                      </span>
                      <span className="mt-0.5 text-xs font-mono font-semibold text-ink inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-pine" />~{p.typicalTurnaroundDays}d
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                        Deal Size
                      </span>
                      <span className="mt-0.5 text-xs font-mono font-semibold text-ink tabular-nums block">
                        {formatCurrency(p.minDealSize, "CAD", true)}–
                        {formatCurrency(p.maxDealSize, "CAD", true)}
                      </span>
                    </div>
                  </div>

                  {/* Band 3: Concise Fit Tags */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded text-[11px] bg-pine-soft/70 text-pine font-medium">
                      {regions.includes("ALL_CA")
                        ? "National Canada"
                        : `Serves ${regions.slice(0, 4).join(", ")}`}
                    </span>
                    {creds.slice(0, 2).map((c) => (
                      <span
                        key={c}
                        className="px-2 py-0.5 rounded text-[11px] bg-subtle text-ink-secondary"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-hairline flex items-center justify-between gap-2 text-xs">
                  <StatusBadge status={p.availability} />
                  <Link
                    href={`/provider?id=${p.id}`}
                    className="inline-flex items-center gap-1 font-semibold text-pine hover:text-pine-hover shrink-0"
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
                  Newly registered firms immediately appear in live project matching scores.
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
                    Primary Discipline
                  </label>
                  <select
                    value={firmCategory}
                    onChange={(e) => setFirmCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-hairline bg-canvas text-ink"
                  >
                    {SERVICE_CATEGORY_LIST.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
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
