"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  FileText,
  Link2,
  Lock,
  MapPin,
  Shield,
  Sparkles,
  Square,
  Upload,
  Users,
} from "lucide-react";
import {
  ASSET_CLASSES,
  CANADIAN_PROVINCES,
  DEAL_TYPES,
  PROPERTY_ENTRY_TYPES,
  SPECIAL_FLAGS,
  formatCurrency,
  type AssetClass,
  type DealType,
  type PropertyCategory,
  type ServiceCategory,
} from "@/lib/constants";
import {
  DOCUMENT_TYPE_CATALOG,
  getSuggestedDocumentTypesForCategory,
  type DocumentType,
} from "@/lib/information-exchange";
import {
  MARKET_DISCLOSURE_PRESETS,
  buildAnonymousTeaserTitle,
  formatAreaBand,
  formatPriceBand,
  inferDisclosureLevelFromFlags,
  type InfoRequestUnlockLevel,
  type MarketDisclosureLevel,
} from "@/lib/project-privacy";
import { parseProjectDocumentText } from "@/lib/document-parser";
import { CategoryTag, MatchScorePill, StatusBadge } from "@/components/ui";
import { useAuth } from "@/components/AuthProvider";

interface LiveMatchedProvider {
  id: string;
  name: string;
  hqCity: string;
  hqRegion: string;
  contactName: string;
  tagline: string;
  typicalFeeRange: string;
  typicalTurnaroundDays: number;
  rating: number;
  completedDeals: number;
  availability: string;
  score: number;
  reasons: string[];
}

interface EnrichedBlueprintItem {
  category: string;
  title: string;
  pluralLabel: string;
  shortLabel: string;
  priority: "REQUIRED" | "RECOMMENDED" | "OPTIONAL";
  scopeSummary: string;
  targetBudget: number | null;
  daysBeforeClose: number;
  selectedByDefault: boolean;
  matchedCount: number;
  strongMatchCount: number;
  topMatches: LiveMatchedProvider[];
  enabled: boolean;
}

export default function NewProjectPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Entry category & transaction parameters
  const [propertyCategory, setPropertyCategory] = useState<PropertyCategory>("LAND_FOR_DEVELOPMENT");
  const [dealType, setDealType] = useState<DealType>("GROUND_UP_DEVELOPMENT");
  const [assetClass, setAssetClass] = useState<AssetClass>("MIXED_USE");

  // Project identity
  const [name, setName] = useState("Cambie Corridor Mixed-Use Infill Development");
  const [sponsorName, setSponsorName] = useState(
    user?.role === "PROJECT_OWNER" ? user.organizationName : "Northbridge Capital Partners"
  );
  const [sponsorContact, setSponsorContact] = useState(
    user?.role === "PROJECT_OWNER"
      ? `${user.name}${user.title ? `, ${user.title}` : ""}`
      : "Elena Vance, Managing Principal"
  );

  // Location (Canada)
  const [address, setAddress] = useState("3450 Cambie Street");
  const [city, setCity] = useState("Vancouver");
  const [region, setRegion] = useState("BC");

  // Potential Site & Building Statistics
  const [lotAreaSqFt, setLotAreaSqFt] = useState<number>(22_500);
  const [squareFeet, setSquareFeet] = useState<number>(112_500);
  const [storeys, setStoreys] = useState<number>(10);
  const [units, setUnits] = useState<string>("118");
  const [zoningCode, setZoningCode] = useState<string>("CD-1 / Rezoning Target (FSR 5.0)");
  const [purchasePrice, setPurchasePrice] = useState<number>(58_000_000);
  const [loanAmount, setLoanAmount] = useState<number>(40_600_000);
  const [inPlaceNoi, setInPlaceNoi] = useState<string>("3480000");
  const [occupancyPct, setOccupancyPct] = useState<string>("97.0");
  const [waltYears, setWaltYears] = useState<string>("");
  // Projected Capital Stack, Income, OpEx & Construction Budget
  const [showUnderwritingDrawer, setShowUnderwritingDrawer] = useState(true);
  const [seniorDebtRate, setSeniorDebtRate] = useState<string>("5.85");
  const [mezzanineDebtAmount, setMezzanineDebtAmount] = useState<string>("");
  const [preferredEquityAmount, setPreferredEquityAmount] = useState<string>("8700000");
  const [sponsorEquityAmount, setSponsorEquityAmount] = useState<string>("");
  const [projectedGrossIncome, setProjectedGrossIncome] = useState<string>("5240000");
  const [vacancyRatePct, setVacancyRatePct] = useState<string>("3.5");
  const [projectedOperatingExpenses, setProjectedOperatingExpenses] = useState<string>("1480000");
  const [exitCapRatePct, setExitCapRatePct] = useState<string>("5.25");
  const [landAcquisitionCost, setLandAcquisitionCost] = useState<string>("14500000");
  const [hardCosts, setHardCosts] = useState<string>("30800000");
  const [softCosts, setSoftCosts] = useState<string>("6400000");
  const [financingCarryCosts, setFinancingCarryCosts] = useState<string>("4100000");
  const [contingencyAmount, setContingencyAmount] = useState<string>("2200000");
  const [intakeDocType, setIntakeDocType] = useState<DocumentType>("RENT_ROLL_T12");
  const [intakeFiles, setIntakeFiles] = useState<
    { file: File; docType: DocumentType; summary: string }[]
  >([]);
  const [extractNotice, setExtractNotice] = useState<string | null>(null);
  const [targetCloseDate, setTargetCloseDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 75);
    return d.toISOString().split("T")[0];
  });
  const [description, setDescription] = useState(
    "Infill land assembly targeting a 10-storey purpose-built rental and ground-floor commercial development near rapid transit. Seeking construction financing, RPP land-use planning, architecture, AACI appraisal, PQS cost consulting, and legal counsel."
  );
  const [specialFlags, setSpecialFlags] = useState<string[]>([
    "REZONING_REQUIRED",
    "CMHC_MLI_SELECT",
  ]);

  // Building Owner Market Privacy & Staged Disclosure Settings (default: Blind Market Teaser)
  const [marketDisclosureLevel, setMarketDisclosureLevel] =
    useState<MarketDisclosureLevel>("ANONYMOUS_TEASER");
  const [showOwnerNameToMarket, setShowOwnerNameToMarket] = useState(false);
  const [showProjectNameToMarket, setShowProjectNameToMarket] = useState(false);
  const [showAddressToMarket, setShowAddressToMarket] = useState(false);
  const [showDetailedStatsToMarket, setShowDetailedStatsToMarket] = useState(false);
  const [infoRequestUnlockLevel, setInfoRequestUnlockLevel] =
    useState<InfoRequestUnlockLevel>("PROJECT_DETAILS");

  // Reusable Guarantor & Sponsor Profiles
  const [savedGuarantors, setSavedGuarantors] = useState<
    {
      id: string;
      fullName: string;
      title: string | null;
      organizationName: string;
      netWorth: number;
      liquidAssets: number;
      province: string;
    }[]
  >([]);
  const [selectedGuarantorIds, setSelectedGuarantorIds] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/guarantors", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.guarantors) setSavedGuarantors(data.guarantors);
      })
      .catch(() => {});
  }, []);

  function toggleGuarantorSelection(id: string) {
    setSelectedGuarantorIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function applyDisclosurePreset(presetVal: Exclude<MarketDisclosureLevel, "CUSTOM">) {
    const preset = MARKET_DISCLOSURE_PRESETS.find((p) => p.value === presetVal);
    if (!preset) return;
    setMarketDisclosureLevel(presetVal);
    setShowOwnerNameToMarket(preset.flags.showOwnerNameToMarket);
    setShowProjectNameToMarket(preset.flags.showProjectNameToMarket);
    setShowAddressToMarket(preset.flags.showAddressToMarket);
    setShowDetailedStatsToMarket(preset.flags.showDetailedStatsToMarket);
  }

  function toggleMarketField(
    field: "owner" | "projectName" | "address" | "detailedStats"
  ) {
    const next = {
      showOwnerNameToMarket:
        field === "owner" ? !showOwnerNameToMarket : showOwnerNameToMarket,
      showProjectNameToMarket:
        field === "projectName" ? !showProjectNameToMarket : showProjectNameToMarket,
      showAddressToMarket:
        field === "address" ? !showAddressToMarket : showAddressToMarket,
      showDetailedStatsToMarket:
        field === "detailedStats"
          ? !showDetailedStatsToMarket
          : showDetailedStatsToMarket,
    };
    setShowOwnerNameToMarket(next.showOwnerNameToMarket);
    setShowProjectNameToMarket(next.showProjectNameToMarket);
    setShowAddressToMarket(next.showAddressToMarket);
    setShowDetailedStatsToMarket(next.showDetailedStatsToMarket);
    setMarketDisclosureLevel(inferDisclosureLevelFromFlags(next));
  }

  // Live matched blueprint & selected connections
  const [blueprint, setBlueprint] = useState<EnrichedBlueprintItem[]>([]);
  const [expandedCategory, setExpandedCategory] = useState<string | null>("APPRAISER");
  const [selectedConnections, setSelectedConnections] = useState<Record<string, string[]>>({});

  // Apply smart preset when switching Property Entry Type
  function selectPropertyEntry(entry: (typeof PROPERTY_ENTRY_TYPES)[number]) {
    setPropertyCategory(entry.value);
    setDealType(entry.defaultDealType);
    setAssetClass(entry.defaultAssetClass);
    setZoningCode(entry.defaultZoning);
    setSpecialFlags(entry.defaultFlags);
    setSelectedConnections({});

    if (entry.value === "INDUSTRIAL") {
      setName("Highway 401 Logistics Facility Acquisition");
      setCity("Mississauga");
      setRegion("ON");
      setAddress("6250 Cantay Road");
      setLotAreaSqFt(392_000);
      setSquareFeet(168_000);
      setStoreys(1);
      setUnits("");
      setPurchasePrice(38_500_000);
      setLoanAmount(25_000_000);
    } else if (entry.value === "EXISTING_COMMERCIAL") {
      setName("Queen West Retail & Creative Office Acquisition");
      setCity("Toronto");
      setRegion("ON");
      setAddress("480 Queen Street West");
      setLotAreaSqFt(18_500);
      setSquareFeet(76_000);
      setStoreys(5);
      setUnits("");
      setPurchasePrice(34_000_000);
      setLoanAmount(22_100_000);
    } else if (entry.value === "LAND_FOR_DEVELOPMENT") {
      setName("Cambie Corridor Mixed-Use Infill Development");
      setCity("Vancouver");
      setRegion("BC");
      setAddress("3450 Cambie Street");
      setLotAreaSqFt(22_500);
      setSquareFeet(112_500);
      setStoreys(10);
      setUnits("118");
      setPurchasePrice(58_000_000);
      setLoanAmount(40_600_000);
    } else if (entry.value === "MULTIFAMILY_EXISTING") {
      setName("Beltline 124-Unit Purpose-Built Rental Acquisition");
      setCity("Calgary");
      setRegion("AB");
      setAddress("1120 12th Avenue SW");
      setLotAreaSqFt(26_000);
      setSquareFeet(104_000);
      setStoreys(8);
      setUnits("124");
      setPurchasePrice(41_000_000);
      setLoanAmount(29_500_000);
    } else if (entry.value === "VALUE_ADD_CONVERSION") {
      setName("Griffintown Heritage Timber Loft Repositioning");
      setCity("Montréal");
      setRegion("QC");
      setAddress("1420 Rue Peel");
      setLotAreaSqFt(19_200);
      setSquareFeet(82_000);
      setStoreys(6);
      setUnits("");
      setPurchasePrice(27_500_000);
      setLoanAmount(19_250_000);
    }
  }

  // Live call to /api/blueprint so match counts ("5 Appraisers match this profile", etc.) are real DB scores
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingMatches(true);
      try {
        const res = await fetch("/api/blueprint", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            dealType,
            assetClass,
            region,
            purchasePrice: Number(purchasePrice) || 25_000_000,
            loanAmount: Number(loanAmount) || 0,
            squareFeet: Number(squareFeet) || 80_000,
            targetCloseDate,
            specialFlags,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setBlueprint((prev) => {
            const prevEnabled = new Map(prev.map((p) => [p.category, p.enabled]));
            return (data.blueprint as Omit<EnrichedBlueprintItem, "enabled">[]).map((item) => ({
              ...item,
              enabled: prevEnabled.has(item.category)
                ? prevEnabled.get(item.category)!
                : item.selectedByDefault,
            }));
          });
        }
      } catch {
        // Ignore aborted fetch
      } finally {
        setLoadingMatches(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [dealType, assetClass, region, purchasePrice, loanAmount, squareFeet, targetCloseDate, specialFlags]);

  const ltv = useMemo(() => {
    if (!purchasePrice || purchasePrice <= 0 || !loanAmount) return 0;
    return Math.round((loanAmount / purchasePrice) * 1000) / 10;
  }, [purchasePrice, loanAmount]);

  const computedFsr = useMemo(() => {
    if (!lotAreaSqFt || lotAreaSqFt <= 0 || !squareFeet) return null;
    return (squareFeet / lotAreaSqFt).toFixed(2);
  }, [lotAreaSqFt, squareFeet]);

  const lotAcres = useMemo(() => {
    if (!lotAreaSqFt || lotAreaSqFt <= 0) return null;
    return (lotAreaSqFt / 43_560).toFixed(2);
  }, [lotAreaSqFt]);

  const enabledItems = blueprint.filter((i) => i.enabled);
  const totalMatchedParties = enabledItems.reduce((sum, i) => sum + i.matchedCount, 0);
  const totalSelectedToConnect = Object.entries(selectedConnections).reduce(
    (sum, [cat, ids]) =>
      enabledItems.some((e) => e.category === cat) ? sum + ids.length : sum,
    0
  );
  const estimatedAdvisoryFees = enabledItems.reduce(
    (sum, item) => sum + (item.targetBudget ?? 0),
    0
  );

  const toggleFlag = (flag: string) => {
    setSpecialFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  const toggleService = (category: string) => {
    setBlueprint((prev) =>
      prev.map((item) =>
        item.category === category ? { ...item, enabled: !item.enabled } : item
      )
    );
  };

  const toggleConnectProvider = (category: string, providerId: string) => {
    setSelectedConnections((prev) => {
      const current = prev[category] ?? [];
      const next = current.includes(providerId)
        ? current.filter((id) => id !== providerId)
        : [...current, providerId];
      return { ...prev, [category]: next };
    });
  };

  const selectTopMatchesAllCategories = () => {
    const next: Record<string, string[]> = {};
    for (const item of enabledItems) {
      next[item.category] = item.topMatches.slice(0, 2).map((m) => m.id);
    }
    setSelectedConnections(next);
  };

  async function handleIntakeFileUpload(file: File | null) {
    if (!file) return;
    let summary = `Uploaded supporting project document: ${file.name}.`;

    if (/\.(csv|tsv|txt|json)$/i.test(file.name)) {
      const text = await file.text();
      const extracted = parseProjectDocumentText(file.name, text);
      if (extracted.squareFeet) setSquareFeet(extracted.squareFeet);
      if (extracted.lotAreaSqFt) setLotAreaSqFt(extracted.lotAreaSqFt);
      if (extracted.storeys) setStoreys(extracted.storeys);
      if (extracted.units) setUnits(String(extracted.units));
      if (extracted.inPlaceNoi) setInPlaceNoi(String(extracted.inPlaceNoi));
      if (extracted.occupancyPct !== undefined) setOccupancyPct(String(extracted.occupancyPct));
      if (extracted.waltYears !== undefined) setWaltYears(String(extracted.waltYears));
      if (extracted.zoningCode) setZoningCode(extracted.zoningCode);
      if (extracted.generatedSummary) {
        summary = extracted.generatedSummary;
        setExtractNotice(
          `Extracted accurate statistics from ${file.name} — building GFA, units, occupancy, and NOI updated automatically and ready to share with matched providers.`
        );
      }
    } else {
      setExtractNotice(
        `Attached ${file.name} — it will be published into the Information Exchange vault and routed to relevant matched providers upon project creation.`
      );
    }

    setIntakeFiles((prev) => [...prev, { file, docType: intakeDocType, summary }]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (enabledItems.length === 0) {
      setError("Select at least one ancillary service discipline to create your project.");
      return;
    }

    setSubmitting(true);
    try {
      // Filter selected connections to only enabled categories
      const activeConnections: Record<string, string[]> = {};
      for (const item of enabledItems) {
        const ids = selectedConnections[item.category] ?? [];
        if (ids.length > 0) {
          activeConnections[item.category] = ids;
        }
      }

      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          sponsorName,
          sponsorContact,
          propertyCategory,
          dealType,
          assetClass,
          address,
          city,
          region,
          country: "CA",
          currency: "CAD",
          purchasePrice: Number(purchasePrice),
          loanAmount: Number(loanAmount),
          squareFeet: Number(squareFeet),
          lotAreaSqFt: lotAreaSqFt ? Number(lotAreaSqFt) : null,
          storeys: storeys ? Number(storeys) : null,
          zoningCode: zoningCode.trim() || null,
          units: units ? Number(units) : null,
          inPlaceNoi: inPlaceNoi ? Number(inPlaceNoi) : null,
          occupancyPct: occupancyPct !== "" ? Number(occupancyPct) : null,
          waltYears: waltYears !== "" ? Number(waltYears) : null,
          statsVerifiedFromDocs: intakeFiles.length > 0,
          capitalStackMode: "PROJECTED",
          seniorDebtAmount: loanAmount ? Number(loanAmount) : null,
          seniorDebtRate: seniorDebtRate !== "" ? Number(seniorDebtRate) : null,
          mezzanineDebtAmount: mezzanineDebtAmount !== "" ? Number(mezzanineDebtAmount) : null,
          preferredEquityAmount: preferredEquityAmount !== "" ? Number(preferredEquityAmount) : null,
          sponsorEquityAmount: sponsorEquityAmount !== "" ? Number(sponsorEquityAmount) : null,
          projectedGrossIncome: projectedGrossIncome !== "" ? Number(projectedGrossIncome) : null,
          vacancyRatePct: vacancyRatePct !== "" ? Number(vacancyRatePct) : null,
          projectedOperatingExpenses:
            projectedOperatingExpenses !== "" ? Number(projectedOperatingExpenses) : null,
          exitCapRatePct: exitCapRatePct !== "" ? Number(exitCapRatePct) : null,
          landAcquisitionCost: landAcquisitionCost !== "" ? Number(landAcquisitionCost) : null,
          hardCosts: hardCosts !== "" ? Number(hardCosts) : null,
          softCosts: softCosts !== "" ? Number(softCosts) : null,
          financingCarryCosts: financingCarryCosts !== "" ? Number(financingCarryCosts) : null,
          contingencyAmount: contingencyAmount !== "" ? Number(contingencyAmount) : null,
          marketDisclosureLevel,
          showOwnerNameToMarket,
          showProjectNameToMarket,
          showAddressToMarket,
          showDetailedStatsToMarket,
          infoRequestUnlockLevel,
          targetCloseDate,
          description,
          specialFlags,
          guarantorIds: selectedGuarantorIds,
          connectionsByCategory: activeConnections,
          requirements: enabledItems.map((item) => ({
            category: item.category,
            title: item.title,
            priority: item.priority,
            scopeSummary: item.scopeSummary,
            targetBudget: item.targetBudget,
            daysBeforeClose: item.daysBeforeClose,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create project. Check all required fields.");
        setSubmitting(false);
        return;
      }

      // Upload any attached owner documents directly into the new project's Information Exchange vault
      for (const item of intakeFiles) {
        const fd = new FormData();
        fd.append("docType", item.docType);
        fd.append("status", "VERIFIED");
        fd.append("summaryData", item.summary);
        fd.append("shareWithInvited", "true");
        fd.append("uploadedBy", sponsorContact);
        fd.append("file", item.file);
        await fetch(`/api/projects/${data.project.id}/documents`, {
          method: "POST",
          body: fd,
        });
      }

      router.push(
        intakeFiles.length > 0
          ? `/projects/${data.project.id}?tab=dataroom`
          : `/projects/${data.project.id}?tab=matching`
      );
    } catch {
      setError("Network error while creating project.");
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Deals & Projects
        </Link>
        <h1 className="font-editorial text-3xl sm:text-4xl text-ink">
          New Canadian Project Entry & Party Matcher
        </h1>
        <p className="text-sm text-ink-secondary mt-1 max-w-3xl">
          Choose your property entry type, enter site and potential building statistics, and see live counts of matching Canadian appraisers, architects, lenders, planners, engineers, and lawyers ready to connect.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Project Entry + Building Statistics (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* 01 · Property Entry Type */}
          <section className="arch-card rounded-xl p-6 space-y-4">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-pine">
                01 · Project Entry Type
              </span>
              <h2 className="text-base font-semibold text-ink mt-0.5">
                What type of commercial real estate project are you entering?
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PROPERTY_ENTRY_TYPES.map((entry) => {
                const active = propertyCategory === entry.value;
                return (
                  <button
                    key={entry.value}
                    type="button"
                    onClick={() => selectPropertyEntry(entry)}
                    className={`text-left p-3.5 rounded-lg border transition-all ${
                      active
                        ? "border-pine bg-pine-soft/65 ring-1 ring-pine"
                        : "border-hairline bg-surface hover:border-border-strong"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">{entry.label}</span>
                      {active && <Check className="w-4 h-4 text-pine shrink-0" />}
                    </div>
                    <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                      {entry.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Fine-tune Deal Mandate & Asset Class */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-hairline">
              <div>
                <label htmlFor="deal-type" className="block text-xs font-medium text-ink-secondary mb-1">
                  Transaction Mandate
                </label>
                <select
                  id="deal-type"
                  value={dealType}
                  onChange={(e) => setDealType(e.target.value as DealType)}
                  className="w-full px-3 py-2 rounded-md border border-hairline bg-surface text-sm text-ink focus:outline-none focus:border-pine"
                >
                  {DEAL_TYPES.map((dt) => (
                    <option key={dt.value} value={dt.value}>
                      {dt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="asset-class" className="block text-xs font-medium text-ink-secondary mb-1">
                  Primary Asset Class
                </label>
                <select
                  id="asset-class"
                  value={assetClass}
                  onChange={(e) => setAssetClass(e.target.value as AssetClass)}
                  className="w-full px-3 py-2 rounded-md border border-hairline bg-surface text-sm text-ink focus:outline-none focus:border-pine"
                >
                  {ASSET_CLASSES.map((ac) => (
                    <option key={ac.value} value={ac.value}>
                      {ac.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* 02 · Potential Building & Site Statistics */}
          <section className="arch-card rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-pine">
                  02 · Site & Potential Building Statistics
                </span>
                <h2 className="text-base font-semibold text-ink mt-0.5">
                  Enter physical parameters, zoning, and Canadian capital structure
                </h2>
              </div>
              <Building2 className="w-5 h-5 text-ink-muted shrink-0" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="project-name" className="block text-xs font-medium text-ink-secondary mb-1">
                  Project / Property Title
                </label>
                <input
                  id="project-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-surface text-sm text-ink focus:outline-none focus:border-pine"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="street-address" className="block text-xs font-medium text-ink-secondary mb-1">
                  Street Address / Site Parcel
                </label>
                <input
                  id="street-address"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-surface text-sm text-ink focus:outline-none focus:border-pine"
                />
              </div>

              <div>
                <label htmlFor="city" className="block text-xs font-medium text-ink-secondary mb-1">
                  Municipality / City
                </label>
                <input
                  id="city"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-surface text-sm text-ink focus:outline-none focus:border-pine"
                />
              </div>

              <div>
                <label htmlFor="province" className="block text-xs font-medium text-ink-secondary mb-1">
                  Province (Canada)
                </label>
                <select
                  id="province"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-surface text-sm text-ink focus:outline-none focus:border-pine"
                >
                  {CANADIAN_PROVINCES.map((prov) => (
                    <option key={prov.code} value={prov.code}>
                      {prov.name} ({prov.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Physical Building Stats Highlight Box */}
            <div className="p-4 rounded-lg bg-canvas border border-hairline space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ink">Building & Site Envelope Statistics</span>
                {computedFsr && (
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-pine-soft text-pine">
                    Implied Density: {computedFsr}x FSR {lotAcres ? `· ${lotAcres} ac` : ""}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="lot-area" className="block text-[11px] font-medium text-ink-secondary mb-1">
                    Site / Lot Area (SF)
                  </label>
                  <input
                    id="lot-area"
                    type="number"
                    min={1000}
                    step={1}
                    value={lotAreaSqFt}
                    onChange={(e) => setLotAreaSqFt(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-md border border-hairline bg-surface text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-pine"
                  />
                </div>

                <div>
                  <label htmlFor="sqft" className="block text-[11px] font-medium text-ink-secondary mb-1">
                    {dealType === "GROUND_UP_DEVELOPMENT" ? "Proposed GFA (SF)" : "Building GFA (SF)"}
                  </label>
                  <input
                    id="sqft"
                    type="number"
                    min={1000}
                    step={1}
                    required
                    value={squareFeet}
                    onChange={(e) => setSquareFeet(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-md border border-hairline bg-surface text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-pine"
                  />
                </div>

                <div>
                  <label htmlFor="storeys" className="block text-[11px] font-medium text-ink-secondary mb-1">
                    Storeys
                  </label>
                  <input
                    id="storeys"
                    type="number"
                    min={1}
                    max={95}
                    step={1}
                    value={storeys}
                    onChange={(e) => setStoreys(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-md border border-hairline bg-surface text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-pine"
                  />
                </div>

                <div>
                  <label htmlFor="units" className="block text-[11px] font-medium text-ink-secondary mb-1">
                    Units (optional)
                  </label>
                  <input
                    id="units"
                    type="number"
                    min={1}
                    step={1}
                    value={units}
                    onChange={(e) => setUnits(e.target.value)}
                    placeholder="—"
                    className="w-full px-2.5 py-2 rounded-md border border-hairline bg-surface text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-pine"
                  />
                </div>

                <div className="col-span-2 sm:col-span-4">
                  <label htmlFor="zoning" className="block text-[11px] font-medium text-ink-secondary mb-1">
                    Current / Target Zoning Designation
                  </label>
                  <input
                    id="zoning"
                    value={zoningCode}
                    onChange={(e) => setZoningCode(e.target.value)}
                    placeholder="e.g., CD-1 / CR 3.0 / E2 Employment Industrial"
                    className="w-full px-3 py-2 rounded-md border border-hairline bg-surface text-xs font-mono text-ink focus:outline-none focus:border-pine"
                  />
                </div>

                <div className="col-span-2">
                  <label htmlFor="in-place-noi" className="block text-[11px] font-medium text-ink-secondary mb-1">
                    In-Place / Stabilized NOI (CAD){" "}
                    {inPlaceNoi && purchasePrice > 0 && (
                      <span className="font-mono text-pine ml-1">
                        ({((Number(inPlaceNoi) / purchasePrice) * 100).toFixed(2)}% cap)
                      </span>
                    )}
                  </label>
                  <input
                    id="in-place-noi"
                    type="number"
                    min={0}
                    step={1}
                    value={inPlaceNoi}
                    onChange={(e) => setInPlaceNoi(e.target.value)}
                    placeholder="e.g., 2920000"
                    className="w-full px-2.5 py-2 rounded-md border border-hairline bg-surface text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-pine"
                  />
                </div>

                <div>
                  <label htmlFor="occupancy-pct" className="block text-[11px] font-medium text-ink-secondary mb-1">
                    Occupancy (%)
                  </label>
                  <input
                    id="occupancy-pct"
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={occupancyPct}
                    onChange={(e) => setOccupancyPct(e.target.value)}
                    placeholder="e.g., 97.3"
                    className="w-full px-2.5 py-2 rounded-md border border-hairline bg-surface text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-pine"
                  />
                </div>

                <div>
                  <label htmlFor="walt-years" className="block text-[11px] font-medium text-ink-secondary mb-1">
                    WALT (Yrs)
                  </label>
                  <input
                    id="walt-years"
                    type="number"
                    min={0}
                    step="0.1"
                    value={waltYears}
                    onChange={(e) => setWaltYears(e.target.value)}
                    placeholder="e.g., 5.5"
                    className="w-full px-2.5 py-2 rounded-md border border-hairline bg-surface text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-pine"
                  />
                </div>
              </div>
            </div>

            {/* Projected Capital Stack, Income, Operating Expenses & Construction Budget */}
            <div className="p-4 rounded-lg bg-canvas border border-hairline space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-ink">
                    Projected Capital Stack, Income, Operating Expenses &amp; Construction Budget (CAD)
                  </p>
                  <p className="text-[11px] text-ink-secondary">
                    Pre-close projected underwriting &amp; budget breakdown — can be refined anytime in the Project Statistics tab.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowUnderwritingDrawer((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-pine hover:underline shrink-0"
                >
                  {showUnderwritingDrawer ? "Hide" : "Expand"}
                  {showUnderwritingDrawer ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {showUnderwritingDrawer && (
                <div className="space-y-3 pt-2 border-t border-hairline/70 text-xs">
                  {/* Capital Stack */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        Senior Debt Rate (%)
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        value={seniorDebtRate}
                        onChange={(e) => setSeniorDebtRate(e.target.value)}
                        placeholder="e.g., 5.25"
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        Mezzanine / 2nd Debt
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={mezzanineDebtAmount}
                        onChange={(e) => setMezzanineDebtAmount(e.target.value)}
                        placeholder="Optional"
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        JV / Preferred Equity
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={preferredEquityAmount}
                        onChange={(e) => setPreferredEquityAmount(e.target.value)}
                        placeholder="Optional"
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        Sponsor Equity (auto if blank)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={sponsorEquityAmount}
                        onChange={(e) => setSponsorEquityAmount(e.target.value)}
                        placeholder="Auto-balanced"
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                  </div>

                  {/* Projected Income & OpEx */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        Projected Gross Income / yr
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={projectedGrossIncome}
                        onChange={(e) => setProjectedGrossIncome(e.target.value)}
                        placeholder="e.g., 5240000"
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        Vacancy Rate (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.1"
                        value={vacancyRatePct}
                        onChange={(e) => setVacancyRatePct(e.target.value)}
                        placeholder="3.5"
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        Projected OpEx / yr
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={projectedOperatingExpenses}
                        onChange={(e) => setProjectedOperatingExpenses(e.target.value)}
                        placeholder="e.g., 1480000"
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        Target Exit Cap Rate (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={25}
                        step="0.05"
                        value={exitCapRatePct}
                        onChange={(e) => setExitCapRatePct(e.target.value)}
                        placeholder="5.25"
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                  </div>

                  {/* Construction / CapEx Budget */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        Land / Acquisition
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={landAcquisitionCost}
                        onChange={(e) => setLandAcquisitionCost(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        Hard Construction
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={hardCosts}
                        onChange={(e) => setHardCosts(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        Soft Costs &amp; DCs
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={softCosts}
                        onChange={(e) => setSoftCosts(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        Financing &amp; Carry
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={financingCarryCosts}
                        onChange={(e) => setFinancingCarryCosts(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-ink-secondary mb-1">
                        Contingency
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={contingencyAmount}
                        onChange={(e) => setContingencyAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface font-mono text-ink"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Upload Supporting Project Information to Verify Stats & Share with Relevant Providers */}
            <div className="p-4 rounded-lg bg-pine-soft/45 border border-[#c3dad2] space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-pine flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    Upload Project Information (Rent Roll, Corporate Docs, Survey, APS)
                  </p>
                  <p className="text-[11px] text-ink-secondary mt-0.5">
                    Upload a CSV/TXT/JSON rent roll or spec sheet to auto-populate accurate project statistics above and share directly with relevant matched service providers.
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    id="load-sample-csv-btn"
                    onClick={async () => {
                      const r = await fetch("/samples/sample-canadian-rent-roll.csv");
                      const blob = await r.blob();
                      const sampleFile = new File([blob], "sample-canadian-rent-roll.csv", {
                        type: "text/csv",
                      });
                      await handleIntakeFileUpload(sampleFile);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-surface border border-pine text-pine hover:bg-pine hover:text-white transition-colors"
                  >
                    <Upload className="w-3 h-3" />
                    Load Sample Rent Roll
                  </button>
                  <a
                    href="/samples/sample-canadian-rent-roll.csv"
                    download
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-pine hover:underline"
                  >
                    <Download className="w-3 h-3" />
                    Download CSV
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                <select
                  aria-label="Document category"
                  value={intakeDocType}
                  onChange={(e) => setIntakeDocType(e.target.value as DocumentType)}
                  className="sm:col-span-5 px-2.5 py-2 text-xs rounded-md border border-hairline bg-surface text-ink"
                >
                  {DOCUMENT_TYPE_CATALOG.map((dt) => (
                    <option key={dt.type} value={dt.type}>
                      {dt.shortLabel}
                    </option>
                  ))}
                </select>
                <input
                  id="intake-file-upload"
                  type="file"
                  onChange={(e) => {
                    handleIntakeFileUpload(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                  className="sm:col-span-7 text-xs text-ink-secondary file:mr-2.5 file:py-1.5 file:px-3 file:rounded-md file:border file:border-hairline file:text-xs file:font-medium file:bg-surface file:text-ink hover:file:bg-subtle"
                />
              </div>

              {extractNotice && (
                <div className="flex items-start gap-2 text-xs text-pine bg-surface px-3 py-2 rounded border border-[#c3dad2]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{extractNotice}</span>
                </div>
              )}

              {intakeFiles.length > 0 && (
                <div className="space-y-1.5">
                  {intakeFiles.map((item, idx) => (
                    <div
                      key={`${item.file.name}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded bg-surface border border-hairline text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-3.5 h-3.5 text-pine shrink-0" />
                        <span className="font-mono text-ink truncate">{item.file.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-subtle text-ink-secondary shrink-0">
                          {item.docType.replaceAll("_", " ")}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setIntakeFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[11px] text-ink-muted hover:text-[#a63a2b]"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Financials & Sponsor */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="purchase-price" className="block text-xs font-medium text-ink-secondary mb-1">
                  {dealType === "GROUND_UP_DEVELOPMENT"
                    ? "Total Project Cost (CAD)"
                    : "Purchase Price / Asset Value (CAD)"}
                </label>
                <input
                  id="purchase-price"
                  type="number"
                  min={100000}
                  step={1}
                  required
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-surface text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-pine"
                />
              </div>

              <div>
                <label htmlFor="loan-amount" className="block text-xs font-medium text-ink-secondary mb-1">
                  Requested Debt / Loan (CAD){" "}
                  {ltv > 0 && <span className="font-mono text-pine ml-1">({ltv}% LTV/LTC)</span>}
                </label>
                <input
                  id="loan-amount"
                  type="number"
                  min={0}
                  step={1}
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-surface text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-pine"
                />
              </div>

              <div>
                <label htmlFor="sponsor-name" className="block text-xs font-medium text-ink-secondary mb-1">
                  Project Owner / Sponsor Entity
                </label>
                <input
                  id="sponsor-name"
                  required
                  value={sponsorName}
                  onChange={(e) => setSponsorName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-surface text-sm text-ink focus:outline-none focus:border-pine"
                />
              </div>

              <div>
                <label htmlFor="target-close" className="block text-xs font-medium text-ink-secondary mb-1">
                  Target Closing / Funding Date
                </label>
                <input
                  id="target-close"
                  type="date"
                  required
                  value={targetCloseDate}
                  onChange={(e) => setTargetCloseDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-surface text-sm text-ink focus:outline-none focus:border-pine"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="sponsor-contact" className="block text-xs font-medium text-ink-secondary mb-1">
                  Lead Contact Name &amp; Title
                </label>
                <input
                  id="sponsor-contact"
                  required
                  value={sponsorContact}
                  onChange={(e) => setSponsorContact(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-surface text-sm text-ink focus:outline-none focus:border-pine"
                />
              </div>

              {savedGuarantors.length > 0 && (
                <div className="sm:col-span-2 p-3.5 rounded-lg bg-canvas border border-hairline space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-ink">
                        Attach Saved Guarantor &amp; Sponsor Profiles (Reused Across Financing Applications)
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Selected profiles automatically populate Net Worth, Liquidity &amp; PFS/NOA files for matched Lenders.
                      </p>
                    </div>
                    <Link
                      href="/guarantors"
                      className="text-[11px] font-semibold text-pine hover:underline"
                    >
                      Manage Profiles →
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {savedGuarantors.map((g) => {
                      const active = selectedGuarantorIds.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => toggleGuarantorSelection(g.id)}
                          className={`text-left p-2.5 rounded-lg border flex items-start gap-2 transition-colors ${
                            active
                              ? "border-pine bg-pine-soft/60"
                              : "border-hairline bg-surface hover:border-border-strong"
                          }`}
                        >
                          {active ? (
                            <CheckSquare className="w-4 h-4 text-pine shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-ink truncate">
                              {g.fullName}
                            </p>
                            <p className="text-[11px] text-ink-secondary truncate">
                              {g.organizationName} ({g.province})
                            </p>
                            <p className="text-[10px] font-mono text-pine">
                              PNW {formatCurrency(g.netWorth, "CAD", true)} · Liquid{" "}
                              {formatCurrency(g.liquidAssets, "CAD", true)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="sm:col-span-2">
                <label htmlFor="description" className="block text-xs font-medium text-ink-secondary mb-1">
                  Project Brief (Shared with Connected Parties)
                </label>
                <textarea
                  id="description"
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-surface text-sm text-ink focus:outline-none focus:border-pine"
                />
              </div>
            </div>
          </section>

          {/* 03 · Canadian Regulatory & Complexity Flags */}
          <section className="arch-card rounded-xl p-6 space-y-3">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-pine">
                03 · Canadian Project Triggers
              </span>
              <h2 className="text-base font-semibold text-ink mt-0.5">
                Additional regulatory or financing considerations
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SPECIAL_FLAGS.map((flag) => {
                const active = specialFlags.includes(flag.value);
                return (
                  <button
                    key={flag.value}
                    type="button"
                    onClick={() => toggleFlag(flag.value)}
                    className={`text-left p-3 rounded-lg border flex items-start gap-2.5 transition-colors ${
                      active
                        ? "border-pine bg-pine-soft/50"
                        : "border-hairline bg-surface hover:border-border-strong"
                    }`}
                  >
                    {active ? (
                      <CheckSquare className="w-4 h-4 text-pine shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="text-xs font-semibold text-ink">{flag.label}</p>
                      <p className="text-[11px] text-ink-secondary mt-0.5 leading-snug">
                        {flag.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 04 · Building Owner Privacy & Market Disclosure */}
          <section className="arch-card rounded-xl p-6 space-y-4">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-pine flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                04 · Building Owner Privacy &amp; Market Disclosure
              </span>
              <h2 className="text-base font-semibold text-ink mt-0.5">
                Choose how much the market sees before info approval &amp; engagement
              </h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Start as private as a blind teaser (e.g. &ldquo;
                {buildAnonymousTeaserTitle({
                  city: city || "Toronto",
                  assetClass,
                  dealType,
                })}
                &rdquo;). More details unlock when you approve a provider&apos;s information
                request, and full building &amp; financial data unlocks once they are engaged.
              </p>
            </div>

            {/* 3 Quick Presets */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {MARKET_DISCLOSURE_PRESETS.map((preset) => {
                const active = marketDisclosureLevel === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => applyDisclosurePreset(preset.value)}
                    className={`text-left p-3.5 rounded-lg border transition-all ${
                      active
                        ? "border-pine bg-pine-soft/60 ring-1 ring-pine/30"
                        : "border-hairline bg-surface hover:border-border-strong"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-ink">{preset.shortLabel}</span>
                      {active && (
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-pine text-white">
                          Selected
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-ink-secondary mt-1 leading-snug">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* 4 Granular Field Controls */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                {
                  key: "owner" as const,
                  label: "Owner Name",
                  on: showOwnerNameToMarket,
                },
                {
                  key: "projectName" as const,
                  label: "Project Name",
                  on: showProjectNameToMarket,
                },
                {
                  key: "address" as const,
                  label: "Street Address",
                  on: showAddressToMarket,
                },
                {
                  key: "detailedStats" as const,
                  label: "Detailed Stats",
                  on: showDetailedStatsToMarket,
                },
              ].map((toggle) => (
                <button
                  key={toggle.key}
                  type="button"
                  onClick={() => toggleMarketField(toggle.key)}
                  className={`p-2.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                    toggle.on
                      ? "bg-surface border-pine/50"
                      : "bg-canvas border-hairline hover:border-border-strong"
                  }`}
                >
                  <span className="text-xs font-medium text-ink">{toggle.label}</span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded font-semibold ${
                      toggle.on ? "bg-pine-soft text-pine" : "bg-subtle text-ink-muted"
                    }`}
                  >
                    {toggle.on ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    {toggle.on ? "Shown" : "Hidden"}
                  </span>
                </button>
              ))}
            </div>

            {/* Step-Up Unlock Setting + Live Market Preview */}
            <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  Live Market Preview (Unengaged Service Providers)
                </span>
                <select
                  aria-label="Unlock level on approved info request"
                  value={infoRequestUnlockLevel}
                  onChange={(e) =>
                    setInfoRequestUnlockLevel(e.target.value as InfoRequestUnlockLevel)
                  }
                  className="px-2.5 py-1 text-[11px] rounded border border-hairline bg-surface text-ink"
                >
                  <option value="PROJECT_DETAILS">
                    On Info Approval: Unlock Name, Owner, Address &amp; Core Stats
                  </option>
                  <option value="FULL_DATA">
                    On Info Approval: Unlock Full Data Immediately
                  </option>
                </select>
              </div>
              <div className="p-3 rounded-md bg-surface border border-hairline space-y-1 text-xs">
                <p className="font-semibold text-ink">
                  {showProjectNameToMarket
                    ? name || "Untitled Project"
                    : buildAnonymousTeaserTitle({
                        city: city || "Toronto",
                        assetClass,
                        dealType,
                      })}
                </p>
                <p className="text-[11px] text-ink-secondary">
                  Owner:{" "}
                  <strong className="text-ink">
                    {showOwnerNameToMarket ? sponsorName : "Confidential Building Owner"}
                  </strong>{" "}
                  · Location:{" "}
                  <strong className="text-ink">
                    {showAddressToMarket
                      ? `${address}, ${city}, ${region}`
                      : `${city || "Toronto"}, ${region} (Address hidden)`}
                  </strong>{" "}
                  · Size:{" "}
                  <strong className="font-mono text-ink">
                    {showDetailedStatsToMarket
                      ? `${formatCurrency(purchasePrice, "CAD", true)} · ${squareFeet.toLocaleString("en-CA")} SF`
                      : `${formatPriceBand(purchasePrice)} · ${formatAreaBand(squareFeet)}`}
                  </strong>
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Live Suggested Parties & Match Counts (5 cols) */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
          <div className="arch-card rounded-xl overflow-hidden">
            <div className="p-5 bg-pine text-white space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-white/80">
                  <Sparkles className="w-3.5 h-3.5" />
                  Live Suggested Parties ({region})
                </span>
                <span className="font-mono text-xs bg-white/15 px-2 py-0.5 rounded">
                  {loadingMatches ? "Scoring..." : `${totalMatchedParties} matches`}
                </span>
              </div>
              <h2 className="text-lg font-semibold leading-snug">
                Related Canadian Parties Matched to Your Building Profile
              </h2>
              <p className="text-xs text-white/80 leading-relaxed">
                Based on a {squareFeet.toLocaleString("en-CA")} SF ({storeys} storey
                {computedFsr ? `, ${computedFsr}x FSR` : ""}) {formatCurrency(purchasePrice, "CAD", true)}{" "}
                project in {city || region}. Expand any group to preview and connect parties directly.
              </p>

              <div className="pt-1 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={selectTopMatchesAllCategories}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-pine hover:bg-canvas transition-colors"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Select Top 2 per Discipline
                </button>
                {totalSelectedToConnect > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedConnections({})}
                    className="text-xs text-white/80 hover:text-white underline"
                  >
                    Clear ({totalSelectedToConnect})
                  </button>
                )}
              </div>
            </div>

            {/* Suggested Party Groups */}
            <div className="divide-y divide-hairline max-h-[560px] overflow-y-auto">
              {blueprint.map((item) => {
                const isExpanded = expandedCategory === item.category;
                const chosenIds = selectedConnections[item.category] ?? [];

                return (
                  <div
                    key={item.category}
                    className={`transition-colors ${
                      item.enabled ? "bg-surface" : "bg-canvas/70 opacity-60"
                    }`}
                  >
                    <div className="p-4 space-y-2">
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => toggleService(item.category)}
                          className="mt-0.5 shrink-0 text-pine"
                          aria-label={`Include ${item.pluralLabel}`}
                        >
                          {item.enabled ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-ink-muted" />
                          )}
                        </button>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <CategoryTag category={item.category} />
                            <StatusBadge status={item.priority} showDot={false} />
                          </div>

                          <p className="text-sm font-semibold text-ink leading-snug">
                            {item.title}
                          </p>

                          {/* Prominent Match Count Callout */}
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine">
                              <Users className="w-3.5 h-3.5" />
                              {item.matchedCount} {item.pluralLabel} match this profile
                            </span>

                            {item.enabled && item.topMatches.length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCategory(isExpanded ? null : item.category)
                                }
                                className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-pine"
                              >
                                {chosenIds.length > 0 ? (
                                  <span className="font-mono text-pine font-semibold">
                                    {chosenIds.length} to connect
                                  </span>
                                ) : (
                                  <span>Preview & Connect</span>
                                )}
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Expandable Matched Canadian Firms List */}
                      {item.enabled && isExpanded && item.topMatches.length > 0 && (
                        <div className="mt-3 pl-7 space-y-2.5">
                          {(() => {
                            const suggestedDocs = getSuggestedDocumentTypesForCategory(
                              item.category as ServiceCategory,
                              dealType
                            );
                            if (suggestedDocs.length === 0) return null;
                            const stagedTypes = new Set(intakeFiles.map((f) => f.docType));
                            return (
                              <div className="p-2.5 rounded-lg bg-canvas border border-hairline space-y-1.5">
                                <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted flex items-center gap-1">
                                  <FileText className="w-3 h-3 text-pine" />
                                  Suggested files to share with {item.shortLabel}:
                                </p>
                                <div className="flex flex-wrap gap-1">
                                  {suggestedDocs.slice(0, 6).map((d) => {
                                    const staged = stagedTypes.has(d.type);
                                    return (
                                      <span
                                        key={d.type}
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium ${
                                          staged
                                            ? "bg-pine-soft text-pine border border-[#c3dad2]"
                                            : "bg-surface text-ink-secondary border border-hairline"
                                        }`}
                                      >
                                        {staged && <Check className="w-2.5 h-2.5" />}
                                        {d.shortLabel}
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}

                          {item.topMatches.map((m) => {
                            const isSelected = chosenIds.includes(m.id);
                            return (
                              <div
                                key={m.id}
                                className={`p-2.5 rounded-lg border flex items-start justify-between gap-2.5 transition-colors ${
                                  isSelected
                                    ? "bg-pine-soft/55 border-pine"
                                    : "bg-canvas border-hairline hover:border-border-strong"
                                }`}
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <MatchScorePill score={m.score} />
                                    <span className="text-xs font-semibold text-ink">
                                      {m.name}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-ink-muted flex items-center gap-1">
                                    <MapPin className="w-3 h-3 shrink-0" />
                                    {m.hqCity}, {m.hqRegion} · {m.typicalFeeRange}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => toggleConnectProvider(item.category, m.id)}
                                  className={`shrink-0 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                                    isSelected
                                      ? "bg-pine text-white"
                                      : "bg-surface text-ink border border-hairline hover:border-pine"
                                  }`}
                                >
                                  {isSelected ? "Selected ✓" : "+ Connect"}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer CTA */}
            <div className="p-5 bg-subtle/60 border-t border-hairline space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-ink-secondary">
                  {enabledItems.length} disciplines · Est. third-party fees
                </span>
                <span className="font-mono font-semibold text-sm text-ink tabular-nums">
                  {formatCurrency(estimatedAdvisoryFees, "CAD")}
                </span>
              </div>

              {error && (
                <p className="text-xs text-[#a63a2b] bg-[#fbeae7] px-3 py-2 rounded-md border border-[#ecc4be]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                id="submit-new-project-btn"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-md text-sm font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50 transition-colors shadow-xs"
              >
                <span>
                  {submitting
                    ? "Creating Deal Room..."
                    : totalSelectedToConnect > 0
                      ? `Create Project & Connect ${totalSelectedToConnect} Matched ${
                          totalSelectedToConnect === 1 ? "Party" : "Parties"
                        }`
                      : "Create Project & Open Deal Room"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
