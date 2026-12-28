"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Download,
  EyeOff,
  FileText,
  FolderOpen,
  HardHat,
  Lock,
  Mail,
  MapPin,
  Network,
  Plus,
  Send,
  Share2,
  Sliders,
  Upload,
  X,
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
import {
  DOCUMENT_TYPE_MAP,
  SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES,
  isServiceProviderUploadDoc,
  type DocumentType,
} from "@/lib/information-exchange";
import {
  formatCategoryNames,
  getPrimaryDeliverableForCategory,
} from "@/lib/interparty-routing";
import { CategoryTag, StatusBadge } from "@/components/ui";
import { useAuth } from "@/components/AuthProvider";
import {
  PropertyManagerOperationsSection,
  type ManagedPropertyItem,
} from "./PropertyManagerOperationsSection";
import {
  DevelopmentManagerWorkflowSection,
  type DevelopmentProjectItem,
} from "./DevelopmentManagerWorkflowSection";
import {
  ProviderFeeAgreementModal,
  type SerializedProviderFeeAgreement,
} from "./ProviderFeeAgreementModal";
import type { PrivacyViewMetadata } from "@/lib/project-privacy";
import type {
  SerializedBid,
  SerializedInterPartyRequest,
  SerializedProjectDocument,
  SerializedProvider,
} from "@/components/project/types";

interface MatchingProjectType {
  propertyCategory: string;
  label: string;
  whyNeeded: string;
  urgency: string;
}

interface RelatedPartySummary {
  providerId: string | null;
  firmName: string;
  category: string;
  categoryLabel: string;
  contactName: string | null;
  contactEmail: string | null;
  relationshipStatus: string;
  masked: boolean;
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
    sponsorContact?: string;
    address?: string;
    propertyManagerName?: string | null;
    propertyManagerContact?: string | null;
    partyVisibilityMode?: string;
    allowInterPartyContact?: boolean;
    allowCrossProviderRequests?: boolean;
    autoRouteDeliverables?: boolean;
    defaultFileAccess?: string;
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
    privacyMeta?: PrivacyViewMetadata;
  };
  relevantDocuments: SerializedProjectDocument[];
  lockedDocumentCount?: number;
  relatedParties?: RelatedPartySummary[];
  interPartyRequests?: SerializedInterPartyRequest[];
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
  nextMilestoneSummary?: {
    milestoneTitle: string;
    milestoneDueDate: string | null;
    stepLabel: string;
    isProviderConfirmed: boolean;
    confirmedByFirm: string | null;
    confirmedAt: string | null;
    providerNote: string | null;
    notNeededLabels: string[];
    ownerFiles: { docType: string; shortLabel: string; ready: boolean }[];
    ownerCustomRequests: { id: string; title: string; notes?: string; ready: boolean }[];
    ownerDeliverables: { label: string; ready: boolean }[];
    providerDeliverables: string[];
    providerFiles: {
      docType: string;
      shortLabel: string;
      producerLabel: string;
      uploaded: boolean;
    }[];
    providerCustomItems: { id: string; title: string; notes?: string; uploaded: boolean }[];
    suggestedItems: {
      docType: string;
      shortLabel: string;
      description: string;
      owner: "PROJECT_OWNER" | "SERVICE_PROVIDER";
      producerLabel: string | null;
      defaultNeeded: boolean;
      checked: boolean;
      uploaded: boolean;
    }[];
    savedChecklist: {
      neededDocTypes: string[];
      notNeededDocTypes: string[];
      customItems: {
        id: string;
        title: string;
        notes?: string;
        owner: "PROJECT_OWNER" | "SERVICE_PROVIDER";
        docId?: string | null;
      }[];
      note?: string;
      sentByFirm: string;
      sentAt: string;
    } | null;
  } | null;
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
    | (SerializedProvider & {
        bids: ProviderBidWithProject[];
        feeAgreement?: SerializedProviderFeeAgreement | null;
      })
    | null
  >(null);
  const [showAgreementModal, setShowAgreementModal] = useState(false);
  const [pendingBidOpp, setPendingBidOpp] = useState<ProviderOpportunity | null>(null);
  const [opportunities, setOpportunities] = useState<ProviderOpportunity[]>([]);
  const [matchingProjectTypes, setMatchingProjectTypes] = useState<MatchingProjectType[]>([]);
  const [projectTypeFilter, setProjectTypeFilter] = useState<string>("ALL");
  const [expandedDocsReqId, setExpandedDocsReqId] = useState<string | null>(null);
  const [expandedNetworkReqId, setExpandedNetworkReqId] = useState<string | null>(null);
  const [requestingProjectId, setRequestingProjectId] = useState<string | null>(null);
  const [requestingAccessProjectId, setRequestingAccessProjectId] = useState<string | null>(null);
  const [reqDocTitle, setReqDocTitle] = useState("");
  const [reqDocNotes, setReqDocNotes] = useState("");
  const [sendingInfoReq, setSendingInfoReq] = useState(false);

  // Inter-Party Cross-Provider Request & Deliverable Auto-Route State
  const [peerTarget, setPeerTarget] = useState<{
    reqId: string;
    projectId: string;
    party: RelatedPartySummary | null;
    mode: "DOCUMENT_REQUEST" | "MESSAGE";
  } | null>(null);
  const [peerSubject, setPeerSubject] = useState("");
  const [peerDetails, setPeerDetails] = useState("");
  const [sendingPeer, setSendingPeer] = useState(false);

  const [deliverableReqId, setDeliverableReqId] = useState<string | null>(null);
  const [deliverableTitle, setDeliverableTitle] = useState("");
  const [deliverableSummary, setDeliverableSummary] = useState("");
  const [deliverableFile, setDeliverableFile] = useState<File | null>(null);
  const [postingDeliverable, setPostingDeliverable] = useState(false);
  const [networkBanner, setNetworkBanner] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"managed" | "development" | "rfps" | "bids" | "profile">("rfps");
  const [isAuthorizedPmSession, setIsAuthorizedPmSession] = useState(false);
  const [managedProperties, setManagedProperties] = useState<ManagedPropertyItem[]>([]);
  const [isAuthorizedDmSession, setIsAuthorizedDmSession] = useState(false);
  const [developmentProjects, setDevelopmentProjects] = useState<DevelopmentProjectItem[]>([]);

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

  // Required-items checklist builder state (Service Provider checks Needed / Not Needed + custom items)
  const [editingChecklistReqId, setEditingChecklistReqId] = useState<string | null>(null);
  const [checkedDocTypes, setCheckedDocTypes] = useState<string[]>([]);
  const [customChecklistItems, setCustomChecklistItems] = useState<
    {
      id: string;
      title: string;
      notes: string;
      owner: "PROJECT_OWNER" | "SERVICE_PROVIDER";
      docId?: string | null;
    }[]
  >([]);
  const [newCustomItemTitle, setNewCustomItemTitle] = useState("");
  const [newCustomItemNotes, setNewCustomItemNotes] = useState("");
  const [newCustomItemOwner, setNewCustomItemOwner] = useState<
    "PROJECT_OWNER" | "SERVICE_PROVIDER"
  >("PROJECT_OWNER");
  const [checklistCoverNote, setChecklistCoverNote] = useState("");
  const [savingChecklist, setSavingChecklist] = useState(false);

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
        setIsAuthorizedPmSession(Boolean(data.isAuthorizedPmSession));
        setManagedProperties(data.managedProperties ?? []);
        setIsAuthorizedDmSession(Boolean(data.isAuthorizedDmSession));
        setDevelopmentProjects(data.developmentProjects ?? []);
        setProjectTypeFilter("ALL");
        setExpandedDocsReqId(data.opportunities?.[0]?.requirement?.id ?? null);

        if (data.provider?.category === "PROPERTY_MANAGER") {
          setActiveTab("managed");
        } else if (data.provider?.category === "PROJECT_MANAGER") {
          setActiveTab("development");
        } else {
          setActiveTab((prev) =>
            prev === "managed" || prev === "development" ? "rfps" : prev
          );
        }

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

  async function requestProjectInfoAccess(projectId: string, roleCategory: string) {
    if (!provider) return;
    setRequestingAccessProjectId(projectId);
    setNetworkBanner(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/access-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId: provider.id,
          requesterName: provider.contactName,
          requesterFirm: provider.name,
          requesterRole: roleCategory || provider.category,
          requesterEmail: provider.contactEmail,
          message: `Requesting expanded project information and deal statistics to evaluate and price this ${roleCategory} mandate.`,
          ndaAccepted: true,
        }),
      });
      if (res.ok) {
        setNetworkBanner(
          `Information request sent to the Building Owner for ${provider.name}. Project details unlock once approved.`
        );
        await loadProvider(selectedProviderId);
      }
    } finally {
      setRequestingAccessProjectId(null);
    }
  }

  function openBidComposer(opp: ProviderOpportunity) {
    if (!provider?.feeAgreement) {
      setPendingBidOpp(opp);
      setShowAgreementModal(true);
      return;
    }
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

  function openChecklistBuilder(opp: ProviderOpportunity) {
    if (editingChecklistReqId === opp.requirement.id) {
      setEditingChecklistReqId(null);
      return;
    }
    const summary = opp.nextMilestoneSummary;
    setEditingChecklistReqId(opp.requirement.id);
    setCheckedDocTypes(
      summary?.suggestedItems.filter((i) => i.checked).map((i) => i.docType) ?? []
    );
    setCustomChecklistItems(
      (summary?.savedChecklist?.customItems ?? []).map((c) => ({
        id: c.id,
        title: c.title,
        notes: c.notes ?? "",
        owner: c.owner,
        docId: c.docId ?? null,
      }))
    );
    setChecklistCoverNote(summary?.providerNote ?? "");
    setNewCustomItemTitle("");
    setNewCustomItemNotes("");
    setNewCustomItemOwner("PROJECT_OWNER");
  }

  function toggleChecklistDocType(docType: string) {
    setCheckedDocTypes((prev) =>
      prev.includes(docType) ? prev.filter((d) => d !== docType) : [...prev, docType]
    );
  }

  function addCustomChecklistItem() {
    const cleaned = newCustomItemTitle.trim();
    if (!cleaned) return;
    setCustomChecklistItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}-${prev.length}`,
        title: cleaned,
        notes: newCustomItemNotes.trim(),
        owner: newCustomItemOwner,
        docId: null,
      },
    ]);
    setNewCustomItemTitle("");
    setNewCustomItemNotes("");
  }

  function removeCustomChecklistItem(itemId: string) {
    setCustomChecklistItems((prev) => prev.filter((c) => c.id !== itemId));
  }

  async function handleSendChecklist(opp: ProviderOpportunity) {
    if (!provider || !opp.nextMilestoneSummary) return;
    setSavingChecklist(true);
    setNetworkBanner(null);
    try {
      const allSuggestedTypes = opp.nextMilestoneSummary.suggestedItems.map((i) => i.docType);
      const checkedSet = new Set(checkedDocTypes);
      const notNeededDocTypes = allSuggestedTypes.filter((dt) => !checkedSet.has(dt));

      const res = await fetch(`/api/requirements/${opp.requirement.id}/checklist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId: provider.id,
          sentByFirm: provider.name,
          sentByContact: provider.contactName,
          neededDocTypes: checkedDocTypes,
          notNeededDocTypes,
          customItems: customChecklistItems.map((c) => ({
            id: c.id,
            title: c.title,
            notes: c.notes || undefined,
            owner: c.owner,
            docId: c.docId ?? null,
          })),
          note: checklistCoverNote.trim() || undefined,
        }),
      });

      if (res.ok) {
        const totalNeeded = checkedDocTypes.length + customChecklistItems.length;
        setEditingChecklistReqId(null);
        setNetworkBanner(
          `Sent Required Items List to ${opp.project.sponsorName}: ${totalNeeded} item${
            totalNeeded === 1 ? "" : "s"
          } marked needed, ${notNeededDocTypes.length} marked not needed.`
        );
        await loadProvider(provider.id);
      }
    } finally {
      setSavingChecklist(false);
    }
  }

  async function handleSendPeerRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!provider || !peerTarget || !peerSubject.trim() || !peerDetails.trim()) return;
    setSendingPeer(true);
    setNetworkBanner(null);
    try {
      const targetParty = peerTarget.party;
      const isPm = targetParty?.category === "PROPERTY_MANAGER";
      const res = await fetch(`/api/projects/${peerTarget.projectId}/interparty`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestType: peerTarget.mode,
          fromRole: "SERVICE_PROVIDER",
          fromCategory: provider.category,
          fromName: provider.name,
          fromProviderId: provider.id,
          toRole: targetParty ? (isPm ? "PROPERTY_MANAGER" : "SERVICE_PROVIDER") : "PROJECT_OWNER",
          toCategory: targetParty ? targetParty.category : null,
          toName: targetParty ? targetParty.firmName : "Project Owner",
          toProviderId: targetParty?.providerId ?? null,
          subject: peerSubject.trim(),
          details: peerDetails.trim(),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setPeerTarget(null);
        setPeerSubject("");
        setPeerDetails("");
        setNetworkBanner(
          data.request?.status === "ROUTED_VIA_OWNER"
            ? "Sent privately via Owner / Property Manager per project privacy settings."
            : `Sent directly to ${targetParty?.firmName ?? "Owner"}.`
        );
        await loadProvider(provider.id);
      }
    } finally {
      setSendingPeer(false);
    }
  }

  async function handlePublishDeliverable(e: React.FormEvent, opp: ProviderOpportunity) {
    e.preventDefault();
    if (!provider || !deliverableSummary.trim()) return;
    setPostingDeliverable(true);
    setNetworkBanner(null);
    try {
      const primaryDeliv = getPrimaryDeliverableForCategory(provider.category);
      const fd = new FormData();
      fd.append("docType", primaryDeliv.docType);
      fd.append("title", deliverableTitle.trim() || `${primaryDeliv.label} — ${opp.project.name}`);
      fd.append("status", "VERIFIED");
      fd.append("summaryData", deliverableSummary.trim());
      fd.append(
        "relevantCategories",
        JSON.stringify(Array.from(new Set([provider.category, ...primaryDeliv.autoRoutesTo])))
      );
      fd.append("shareWithInvited", "true");
      fd.append("accessScope", "DISCIPLINE_SCOPED");
      fd.append("uploadedBy", provider.name);
      fd.append("uploadedByRole", "SERVICE_PROVIDER");
      fd.append("sourceCategory", provider.category);
      fd.append("sourceProviderId", provider.id);
      if (deliverableFile) {
        fd.append("file", deliverableFile);
      }

      const res = await fetch(`/api/projects/${opp.project.id}/documents`, {
        method: "POST",
        body: fd,
      });
      if (res.ok) {
        const data = await res.json();
        const routed: string[] = data.autoRoutedCategories ?? [];
        setDeliverableReqId(null);
        setDeliverableTitle("");
        setDeliverableSummary("");
        setDeliverableFile(null);
        setNetworkBanner(
          routed.length > 0
            ? `Published "${primaryDeliv.label}" — automatically routed to ${formatCategoryNames(routed)}.`
            : `Published "${primaryDeliv.label}" to the Owner's Portfolio Vault.`
        );
        await loadProvider(provider.id);
      }
    } finally {
      setPostingDeliverable(false);
    }
  }

  async function handleFulfillPeerRequest(reqId: string) {
    if (!provider) return;
    await fetch(`/api/interparty/${reqId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "FULFILLED",
        responseNote: `Fulfilled by ${provider.name} (${provider.contactName}).`,
      }),
    });
    await loadProvider(provider.id);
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

      {/* Service Provider Fee & Non-Circumvention Agreement Status Banner */}
      {provider && (
        <section
          className={`rounded-xl px-4 py-3 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            provider.feeAgreement
              ? "bg-pine-soft/50 border-pine/25 text-ink"
              : "bg-[#fff8eb] border-[#e4d3b3] text-ink"
          }`}
        >
          <div className="space-y-0.5">
            <p className="font-semibold flex items-center gap-1.5">
              {provider.feeAgreement ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-pine shrink-0" />
                  <span>
                    Archeon Provider Fee &amp; Non-Circumvention Agreement Signed (
                    {provider.feeAgreement.agreementVersion})
                  </span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-brass shrink-0" />
                  <span>
                    Action Required Prior to Bidding: Sign the Provider Fee &amp; Non-Circumvention
                    Agreement
                  </span>
                </>
              )}
            </p>
            <p className="text-[11px] text-ink-secondary">
              {provider.feeAgreement
                ? `Signed by ${provider.feeAgreement.signedByName} (${provider.feeAgreement.signedByTitle}) on ${formatDate(provider.feeAgreement.signedAt)} · Lead discovery & 12-month off-platform payment entitlement active.`
                : "Confirm that Archeon earns a flat connection fee whenever a lead is found through the platform, including if payment is handled separately outside the platform."}
            </p>
          </div>
          <button
            type="button"
            id="provider-sign-agreement-btn"
            onClick={() => setShowAgreementModal(true)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold shrink-0 transition-colors ${
              provider.feeAgreement
                ? "bg-surface border border-hairline text-ink hover:border-pine"
                : "bg-pine text-white hover:bg-pine-hover shadow-xs"
            }`}
          >
            {provider.feeAgreement ? "View Signed Contract" : "Review & Sign Agreement"}
          </button>
        </section>
      )}

      {showAgreementModal && provider && (
        <ProviderFeeAgreementModal
          provider={provider}
          onClose={() => {
            setShowAgreementModal(false);
            setPendingBidOpp(null);
          }}
          onSigned={async (agreement) => {
            setProvider((prev) => (prev ? { ...prev, feeAgreement: agreement } : prev));
            setShowAgreementModal(false);
            if (pendingBidOpp) {
              const target = pendingBidOpp;
              setPendingBidOpp(null);
              setBiddingOpp(target);
              setBidSuccess(null);
              setTurnaroundDays(provider.typicalTurnaroundDays ?? 14);
            }
          }}
        />
      )}

      {/* Portal Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-hairline pb-3">
        {provider?.category === "PROPERTY_MANAGER" && (
          <button
            id="provider-tab-managed"
            type="button"
            onClick={() => setActiveTab("managed")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "managed"
                ? "bg-pine text-white shadow-xs"
                : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
            }`}
          >
            <Building2 className="w-4 h-4" />
            Managed Properties &amp; Operations
            {isAuthorizedPmSession && (
              <span
                className={`font-mono text-xs px-1.5 py-0.5 rounded ${
                  activeTab === "managed"
                    ? "bg-white/20 text-white"
                    : "bg-pine-soft text-pine"
                }`}
              >
                {managedProperties.length}
              </span>
            )}
          </button>
        )}

        {provider?.category === "PROJECT_MANAGER" && (
          <button
            id="provider-tab-development"
            type="button"
            onClick={() => setActiveTab("development")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "development"
                ? "bg-pine text-white shadow-xs"
                : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
            }`}
          >
            <HardHat className="w-4 h-4" />
            Development Phase Workflow
            {isAuthorizedDmSession && (
              <span
                className={`font-mono text-xs px-1.5 py-0.5 rounded ${
                  activeTab === "development"
                    ? "bg-white/20 text-white"
                    : "bg-brass-soft text-brass"
                }`}
              >
                {developmentProjects.length}
              </span>
            )}
          </button>
        )}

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
      ) : activeTab === "managed" && provider?.category === "PROPERTY_MANAGER" ? (
        <PropertyManagerOperationsSection
          isAuthorizedPmSession={isAuthorizedPmSession}
          pmFirmName={provider.name}
          pmContactName={provider.contactName}
          managedProperties={managedProperties}
          onRefresh={() => loadProvider(provider.id)}
        />
      ) : activeTab === "development" && provider?.category === "PROJECT_MANAGER" ? (
        <DevelopmentManagerWorkflowSection
          isAuthorizedDmSession={isAuthorizedDmSession}
          dmFirmName={provider.name}
          dmContactName={provider.contactName}
          developmentProjects={developmentProjects}
          onRefresh={() => loadProvider(provider.id)}
        />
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
              const pm = opp.project.privacyMeta;
              const vis = pm?.visibleFields ?? {
                ownerName: true,
                projectName: true,
                address: true,
                detailedStats: true,
                operatingFinancials: true,
              };
              const isRestricted =
                !vis.ownerName || !vis.projectName || !vis.address || !vis.detailedStats;
              const fsr =
                vis.detailedStats && opp.project.lotAreaSqFt && opp.project.lotAreaSqFt > 0
                  ? (opp.project.squareFeet / opp.project.lotAreaSqFt).toFixed(1)
                  : null;

              return (
                <article key={opp.requirement.id} className="arch-card rounded-xl overflow-hidden">
                  <div className="p-5 space-y-4">
                    {/* Band 1: Project & Mandate Title + Privacy Tier + Primary Action */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-semibold text-ink tracking-tight leading-snug">
                            {opp.project.name}
                          </h2>
                          {pm?.accessTier === "ENGAGED" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pine text-white font-semibold text-[10px]">
                              <CheckCircle2 className="w-3 h-3" />
                              Engaged · Full Data
                            </span>
                          ) : pm?.accessTier === "INFO_APPROVED" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pine-soft text-pine font-semibold text-[10px]">
                              <CheckCircle2 className="w-3 h-3" />
                              Info Unlocked
                            </span>
                          ) : pm?.requestStatus === "PENDING" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brass-soft text-brass border border-[#e4d3b3] font-semibold text-[10px]">
                              <Lock className="w-3 h-3" />
                              Info Request Pending
                            </span>
                          ) : isRestricted ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-subtle text-ink-secondary border border-hairline font-medium text-[10px]">
                              <EyeOff className="w-3 h-3 text-pine" />
                              {!vis.projectName ? "Blind Teaser" : "Summary Listing"}
                            </span>
                          ) : null}
                          {opp.invitation && <StatusBadge status={opp.invitation.status} />}
                          {vis.detailedStats && opp.project.statsVerifiedFromDocs && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pine-soft text-pine font-medium text-[10px]">
                              <CheckCircle2 className="w-3 h-3" />
                              Doc-Verified
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-ink-secondary flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-medium text-pine">{opp.requirement.title}</span>
                          <span className="text-ink-muted">·</span>
                          <span className="inline-flex items-center gap-1 text-ink-muted">
                            <MapPin className="w-3 h-3" />
                            {vis.address && opp.project.address
                              ? `${opp.project.address}, ${opp.project.city}, ${opp.project.region}`
                              : `${opp.project.city}, ${opp.project.region}`}
                          </span>
                          <span className="text-ink-muted">·</span>
                          <span className="text-ink-muted">
                            {vis.ownerName ? opp.project.sponsorName : "Confidential Owner"}
                          </span>
                          <span className="text-ink-muted">·</span>
                          <span className="text-ink-muted">
                            {propCategoryMap[opp.project.propertyCategory ?? ""] ??
                              dealTypeMap[opp.project.dealType] ??
                              opp.project.dealType}
                          </span>
                        </p>
                      </div>

                      <div className="shrink-0 flex flex-wrap items-center gap-2">
                        {isRestricted && pm?.requestStatus !== "PENDING" && !opp.existingBid && (
                          <button
                            type="button"
                            disabled={requestingAccessProjectId === opp.project.id}
                            onClick={() =>
                              requestProjectInfoAccess(opp.project.id, opp.requirement.category)
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-surface text-pine border border-pine hover:bg-pine-soft disabled:opacity-50 transition-colors"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            {requestingAccessProjectId === opp.project.id
                              ? "Requesting..."
                              : "Request Project Info"}
                          </button>
                        )}
                        {opp.existingBid ? (
                          <div className="flex sm:flex-col items-end gap-1">
                            <StatusBadge status={opp.existingBid.status} />
                            <Link
                              href={`/projects/${opp.project.id}?tab=bids`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-pine hover:underline"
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
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover transition-colors shadow-xs"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {isComposing
                              ? "Close Form"
                              : isLender
                                ? "Submit Term Sheet"
                                : "Submit Proposal"}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Band 2: Highlighted Key Terms (Deal Size, Stats/NOI, Timeline, Match) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-canvas border border-hairline">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                          {vis.detailedStats
                            ? isLender
                              ? "Requested Debt"
                              : "Project Value"
                            : "Est. Value Band"}
                        </span>
                        <span className="mt-0.5 text-sm font-mono font-semibold text-ink block tabular-nums">
                          {vis.detailedStats
                            ? isLender && opp.project.loanAmount > 0
                              ? formatCurrency(opp.project.loanAmount, "CAD", true)
                              : formatCurrency(opp.project.purchasePrice, "CAD", true)
                            : pm?.priceBand || "Confidential"}
                        </span>
                        {vis.detailedStats &&
                          isLender &&
                          opp.project.purchasePrice > 0 &&
                          opp.project.loanAmount > 0 && (
                            <span className="text-[11px] font-mono text-ink-muted">
                              {Math.round((opp.project.loanAmount / opp.project.purchasePrice) * 100)}% LTV ·{" "}
                              {formatCurrency(opp.project.purchasePrice, "CAD", true)} value
                            </span>
                          )}
                      </div>

                      <div className="sm:border-l sm:border-hairline sm:pl-3.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                          {vis.detailedStats ? "Building & NOI" : "Approx. Size"}
                        </span>
                        {vis.detailedStats ? (
                          <>
                            <span className="mt-0.5 text-xs font-mono font-semibold text-ink block">
                              {opp.project.squareFeet.toLocaleString("en-CA")} SF
                              {opp.project.storeys ? ` · ${opp.project.storeys}F` : ""}
                              {fsr ? ` · ${fsr}x` : ""}
                            </span>
                            <span className="text-[11px] font-mono text-ink-muted block truncate">
                              {vis.operatingFinancials && opp.project.inPlaceNoi
                                ? `NOI ${formatCurrency(opp.project.inPlaceNoi, "CAD", true)}`
                                : !vis.operatingFinancials
                                  ? "Full financials on engagement"
                                  : opp.project.zoningCode || "Specs attached"}
                              {vis.operatingFinancials &&
                              opp.project.occupancyPct !== null &&
                              opp.project.occupancyPct !== undefined
                                ? ` · ${opp.project.occupancyPct.toFixed(1)}% occ`
                                : ""}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="mt-0.5 text-xs font-mono font-semibold text-ink block">
                              {pm?.areaBand || "Confidential"}
                            </span>
                            <span className="text-[11px] text-ink-muted block">
                              Detailed stats on info approval
                            </span>
                          </>
                        )}
                      </div>

                      <div className="sm:border-l sm:border-hairline sm:pl-3.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                          Target Close
                        </span>
                        <span className="mt-0.5 text-xs font-mono font-semibold text-ink block">
                          {formatDate(opp.project.targetCloseDate)}
                        </span>
                        {opp.requirement.targetBudget && !isLender && (
                          <span className="text-[11px] font-mono text-ink-muted block">
                            Est. {formatCurrency(opp.requirement.targetBudget, "CAD")}
                          </span>
                        )}
                      </div>

                      <div className="sm:border-l sm:border-hairline sm:pl-3.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted block">
                          Match
                        </span>
                        <div className="mt-0.5 flex items-baseline gap-1.5">
                          <span
                            className={`text-sm font-mono font-bold tabular-nums ${
                              opp.matchScore >= 85 ? "text-pine" : "text-brass"
                            }`}
                          >
                            {opp.matchScore}%
                          </span>
                          <span className="text-[11px] text-ink-muted">
                            {opp.matchScore >= 85 ? "Strong fit" : "Good fit"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {opp.invitation?.message && (
                      <p className="text-xs bg-brass-soft/60 text-brass px-3 py-2 rounded-md border border-[#e4d3b3]">
                        <strong>Owner Note:</strong> {opp.invitation.message}
                      </p>
                    )}

                    {/* Band 3: Concise Why-It-Matches Tags */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {opp.matchReasons.slice(0, 3).map((r) => (
                        <span
                          key={r}
                          className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full bg-pine-soft/75 text-pine"
                        >
                          <Check className="w-3 h-3 shrink-0" />
                          {r}
                        </span>
                      ))}
                    </div>

                    {/* Band 4: Two-Sided Deliverables & Customizable Needed/Not-Needed Required Items List */}
                    {opp.nextMilestoneSummary && (() => {
                      const ms = opp.nextMilestoneSummary;
                      const isBuildingChecklist = editingChecklistReqId === opp.requirement.id;
                      const ownerSuggested = ms.suggestedItems.filter(
                        (s) => s.owner === "PROJECT_OWNER"
                      );
                      const providerSuggested = ms.suggestedItems.filter(
                        (s) => s.owner === "SERVICE_PROVIDER"
                      );
                      const checkedSet = new Set(checkedDocTypes);
                      const checkedCount = checkedDocTypes.length + customChecklistItems.length;
                      const notNeededCount = ms.suggestedItems.filter(
                        (s) => !checkedSet.has(s.docType)
                      ).length;

                      return (
                        <div className="rounded-lg border border-hairline bg-canvas/70 overflow-hidden">
                          <div className="px-3.5 py-2.5 bg-pine-soft/45 border-b border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-pine text-white font-semibold">
                                Next Milestone · {ms.stepLabel}
                              </span>
                              <span className="font-semibold text-ink">{ms.milestoneTitle}</span>
                              {ms.isProviderConfirmed ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-surface text-pine border border-[#c3dad2]">
                                  <Check className="w-3 h-3" />
                                  Required List Sent
                                </span>
                              ) : (
                                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-surface text-ink-muted border border-hairline">
                                  Suggested Checklist
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {ms.milestoneDueDate && (
                                <span className="text-[11px] font-mono text-ink-muted">
                                  Target: {formatDate(ms.milestoneDueDate)}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => openChecklistBuilder(opp)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                                  isBuildingChecklist
                                    ? "bg-surface text-ink border border-hairline hover:bg-subtle"
                                    : "bg-pine text-white hover:bg-pine-hover shadow-xs"
                                }`}
                              >
                                <ClipboardList className="w-3.5 h-3.5" />
                                {isBuildingChecklist
                                  ? "Close Checklist"
                                  : ms.isProviderConfirmed
                                    ? "Edit Sent Items List"
                                    : "Select & Send Required Items"}
                              </button>
                            </div>
                          </div>

                          {/* Interactive Service Provider Checklist Builder: Check Needed vs Not Needed + Custom Items */}
                          {isBuildingChecklist ? (
                            <div className="p-4 bg-surface space-y-4 text-xs">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                  <p className="text-xs font-semibold text-ink">
                                    Check what is Needed vs. Not Needed for {opp.project.name}
                                  </p>
                                  <p className="text-[11px] text-ink-secondary">
                                    Archeon suggested the items below for your role. Check what you
                                    need provided, uncheck what is not needed, or add custom items —
                                    then send the list directly to the Project Owner.
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCheckedDocTypes(
                                        ms.suggestedItems
                                          .filter((s) => s.defaultNeeded)
                                          .map((s) => s.docType)
                                      )
                                    }
                                    className="px-2 py-1 rounded text-[11px] font-medium bg-canvas border border-hairline text-ink-secondary hover:border-pine hover:text-pine"
                                  >
                                    Milestone Defaults
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCheckedDocTypes(ms.suggestedItems.map((s) => s.docType))
                                    }
                                    className="px-2 py-1 rounded text-[11px] font-medium bg-canvas border border-hairline text-ink-secondary hover:border-pine hover:text-pine"
                                  >
                                    Check All
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setCheckedDocTypes([])}
                                    className="px-2 py-1 rounded text-[11px] font-medium bg-canvas border border-hairline text-ink-secondary hover:border-pine hover:text-pine"
                                  >
                                    Clear All
                                  </button>
                                </div>
                              </div>

                              {/* Section 1: Suggested Project Owner Files (Needed / Not Needed checkboxes) */}
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <p className="text-[10px] font-mono uppercase tracking-wider font-semibold text-brass">
                                    1. Project Owner Files — Check Needed / Uncheck Not Needed
                                  </p>
                                  <span className="text-[11px] font-mono text-ink-muted">
                                    {
                                      ownerSuggested.filter((s) => checkedSet.has(s.docType)).length
                                    }
                                    /{ownerSuggested.length} needed
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                  {ownerSuggested.map((item) => {
                                    const isNeeded = checkedSet.has(item.docType);
                                    return (
                                      <button
                                        key={item.docType}
                                        type="button"
                                        onClick={() => toggleChecklistDocType(item.docType)}
                                        className={`text-left p-2.5 rounded-lg border transition-all flex items-start gap-2 ${
                                          isNeeded
                                            ? "bg-pine-soft/45 border-pine/60 text-ink"
                                            : "bg-canvas/60 border-hairline text-ink-muted opacity-75 hover:opacity-100"
                                        }`}
                                      >
                                        <span
                                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                            isNeeded
                                              ? "bg-pine border-pine text-white"
                                              : "bg-surface border-border-strong"
                                          }`}
                                        >
                                          {isNeeded && <Check className="w-3 h-3" />}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center justify-between gap-1.5">
                                            <span
                                              className={`text-xs font-semibold truncate ${
                                                isNeeded ? "text-ink" : "line-through text-ink-muted"
                                              }`}
                                            >
                                              {item.shortLabel}
                                            </span>
                                            {item.uploaded ? (
                                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-pine-soft text-pine shrink-0">
                                                In Vault
                                              </span>
                                            ) : (
                                              <span
                                                className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                                                  isNeeded
                                                    ? "bg-brass-soft text-brass"
                                                    : "bg-subtle text-ink-muted"
                                                }`}
                                              >
                                                {isNeeded ? "Needed" : "Not needed"}
                                              </span>
                                            )}
                                          </div>
                                          <p className="text-[10px] text-ink-muted line-clamp-1 mt-0.5">
                                            {item.description}
                                          </p>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Section 2: Suggested Service Provider / Third-Party Files */}
                              {providerSuggested.length > 0 && (
                                <div className="space-y-2 pt-2 border-t border-hairline/70">
                                  <div className="flex items-center justify-between">
                                    <p className="text-[10px] font-mono uppercase tracking-wider font-semibold text-pine">
                                      2. Service Provider / Third-Party Reports — Check Needed / Not Needed
                                    </p>
                                    <span className="text-[11px] font-mono text-ink-muted">
                                      {
                                        providerSuggested.filter((s) => checkedSet.has(s.docType))
                                          .length
                                      }
                                      /{providerSuggested.length} needed
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                    {providerSuggested.map((item) => {
                                      const isNeeded = checkedSet.has(item.docType);
                                      return (
                                        <button
                                          key={item.docType}
                                          type="button"
                                          onClick={() => toggleChecklistDocType(item.docType)}
                                          className={`text-left p-2.5 rounded-lg border transition-all flex items-start gap-2 ${
                                            isNeeded
                                              ? "bg-pine-soft/45 border-pine/60 text-ink"
                                              : "bg-canvas/60 border-hairline text-ink-muted opacity-75 hover:opacity-100"
                                          }`}
                                        >
                                          <span
                                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                              isNeeded
                                                ? "bg-pine border-pine text-white"
                                                : "bg-surface border-border-strong"
                                            }`}
                                          >
                                            {isNeeded && <Check className="w-3 h-3" />}
                                          </span>
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-1.5">
                                              <span
                                                className={`text-xs font-semibold truncate ${
                                                  isNeeded
                                                    ? "text-ink"
                                                    : "line-through text-ink-muted"
                                                }`}
                                              >
                                                {item.shortLabel}
                                              </span>
                                              <span
                                                className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                                                  item.uploaded
                                                    ? "bg-pine-soft text-pine"
                                                    : isNeeded
                                                      ? "bg-subtle text-pine"
                                                      : "bg-subtle text-ink-muted"
                                                }`}
                                              >
                                                {item.uploaded
                                                  ? "Uploaded"
                                                  : isNeeded
                                                    ? item.producerLabel || "Needed"
                                                    : "Not needed"}
                                              </span>
                                            </div>
                                            <p className="text-[10px] text-ink-muted line-clamp-1 mt-0.5">
                                              {item.description}
                                            </p>
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {/* Section 3: Add Custom Required Items */}
                              <div className="space-y-2 pt-2 border-t border-hairline/70">
                                <p className="text-[10px] font-mono uppercase tracking-wider font-semibold text-ink-secondary">
                                  3. Add Custom Items Needed (Beyond Standard List)
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                  <input
                                    type="text"
                                    value={newCustomItemTitle}
                                    onChange={(e) => setNewCustomItemTitle(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        addCustomChecklistItem();
                                      }
                                    }}
                                    placeholder="e.g., 2nd Guarantor Net Worth Statement or Signed Reliance Letter"
                                    className="sm:col-span-5 px-2.5 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
                                  />
                                  <select
                                    aria-label="Who uploads this custom item"
                                    value={newCustomItemOwner}
                                    onChange={(e) =>
                                      setNewCustomItemOwner(
                                        e.target.value as "PROJECT_OWNER" | "SERVICE_PROVIDER"
                                      )
                                    }
                                    className="sm:col-span-3 px-2.5 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
                                  >
                                    <option value="PROJECT_OWNER">Project Owner Upload</option>
                                    <option value="SERVICE_PROVIDER">Service Provider Upload</option>
                                  </select>
                                  <input
                                    type="text"
                                    value={newCustomItemNotes}
                                    onChange={(e) => setNewCustomItemNotes(e.target.value)}
                                    placeholder="Optional instructions..."
                                    className="sm:col-span-3 px-2.5 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
                                  />
                                  <button
                                    type="button"
                                    disabled={!newCustomItemTitle.trim()}
                                    onClick={addCustomChecklistItem}
                                    className="sm:col-span-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold bg-subtle text-ink hover:bg-pine hover:text-white disabled:opacity-40 transition-colors"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    Add
                                  </button>
                                </div>

                                {customChecklistItems.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 pt-1">
                                    {customChecklistItems.map((ci) => (
                                      <span
                                        key={ci.id}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] border ${
                                          ci.owner === "PROJECT_OWNER"
                                            ? "bg-brass-soft/60 text-ink border-[#e4d3b3]"
                                            : "bg-pine-soft/60 text-pine border-[#c3dad2]"
                                        }`}
                                      >
                                        <span className="font-semibold">{ci.title}</span>
                                        <span className="text-[10px] font-mono opacity-75">
                                          ({ci.owner === "PROJECT_OWNER" ? "Owner" : "Provider"})
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => removeCustomChecklistItem(ci.id)}
                                          className="text-ink-muted hover:text-[#a63a2b]"
                                          aria-label={`Remove ${ci.title}`}
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Cover Note + Submit Footer */}
                              <div className="pt-2 border-t border-hairline flex flex-col sm:flex-row sm:items-center gap-2.5">
                                <input
                                  type="text"
                                  value={checklistCoverNote}
                                  onChange={(e) => setChecklistCoverNote(e.target.value)}
                                  placeholder="Optional note to Project Owner (e.g., Needed by Friday to lock rate / issue draft report)"
                                  className="flex-1 px-3 py-1.5 text-xs rounded border border-hairline bg-canvas text-ink"
                                />
                                <div className="flex items-center justify-end gap-2 shrink-0">
                                  <span className="text-[11px] font-mono text-ink-muted">
                                    {checkedCount} needed · {notNeededCount} not needed
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setEditingChecklistReqId(null)}
                                    className="px-2.5 py-1.5 text-xs text-ink-secondary hover:text-ink"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingChecklist}
                                    onClick={() => handleSendChecklist(opp)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50 shadow-xs"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                    {savingChecklist
                                      ? "Sending..."
                                      : `Send Required Items List (${checkedCount})`}
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-hairline text-xs">
                                {/* Left: Project Owner Deliverables & Files to Upload */}
                                <div className="p-3.5 space-y-2">
                                  <p className="text-[10px] font-mono uppercase tracking-wider font-semibold text-brass">
                                    Project Owner Deliverables &amp; Uploads
                                  </p>
                                  {ms.ownerDeliverables.length > 0 && (
                                    <ul className="space-y-1">
                                      {ms.ownerDeliverables.slice(0, 2).map((od) => (
                                        <li
                                          key={od.label}
                                          className="flex items-start gap-1.5 text-ink-secondary leading-snug"
                                        >
                                          <CheckCircle2
                                            className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                              od.ready ? "text-pine" : "text-brass"
                                            }`}
                                          />
                                          <span>{od.label}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                  {ms.providerNote && (
                                    <p className="text-[11px] bg-brass-soft/60 text-ink px-2.5 py-1.5 rounded border border-[#e4d3b3]">
                                      <strong className="text-brass">Your note to owner:</strong>{" "}
                                      {ms.providerNote}
                                    </p>
                                  )}
                                  {(ms.ownerFiles.length > 0 || ms.ownerCustomRequests.length > 0) && (
                                    <div className="pt-1.5 border-t border-hairline/70 space-y-1">
                                      <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
                                        {ms.isProviderConfirmed
                                          ? "Requested Owner Files (Your Confirmed List)"
                                          : "Suggested Project Owner Files to Upload"}
                                      </p>
                                      <div className="flex flex-wrap gap-1.5">
                                        {ms.ownerFiles.map((of) => (
                                          <span
                                            key={of.docType}
                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
                                              of.ready
                                                ? "bg-pine-soft/50 text-pine border-[#c3dad2]"
                                                : "bg-surface text-brass border-[#e4d3b3]"
                                            }`}
                                          >
                                            {of.ready ? (
                                              <Check className="w-3 h-3 shrink-0" />
                                            ) : (
                                              <Upload className="w-3 h-3 shrink-0" />
                                            )}
                                            {of.shortLabel}
                                          </span>
                                        ))}
                                        {ms.ownerCustomRequests.map((cr) => (
                                          <span
                                            key={cr.id}
                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
                                              cr.ready
                                                ? "bg-pine-soft/50 text-pine border-[#c3dad2]"
                                                : "bg-brass-soft/70 text-brass border-[#e4d3b3] font-medium"
                                            }`}
                                          >
                                            {cr.ready ? (
                                              <Check className="w-3 h-3 shrink-0" />
                                            ) : (
                                              <Upload className="w-3 h-3 shrink-0" />
                                            )}
                                            {cr.title}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>

                                {/* Right: Service Provider Deliverables & Files to Upload */}
                                <div className="p-3.5 space-y-2">
                                  <p className="text-[10px] font-mono uppercase tracking-wider font-semibold text-pine">
                                    Your Deliverables &amp; Uploads (Service Provider)
                                  </p>
                                  <ul className="space-y-1">
                                    {ms.providerDeliverables.slice(0, 3).map((pd) => (
                                      <li
                                        key={pd}
                                        className="flex items-start gap-1.5 text-ink-secondary leading-snug"
                                      >
                                        <FileText className="w-3.5 h-3.5 text-pine shrink-0 mt-0.5" />
                                        <span>{pd}</span>
                                      </li>
                                    ))}
                                  </ul>
                                  {(ms.providerFiles.length > 0 ||
                                    ms.providerCustomItems.length > 0) && (
                                    <div className="pt-1.5 border-t border-hairline/70 space-y-1">
                                      <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
                                        Service Provider Files to Upload
                                      </p>
                                      <div className="flex flex-wrap gap-1.5">
                                        {ms.providerFiles.map((pf) => (
                                          <span
                                            key={pf.docType}
                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
                                              pf.uploaded
                                                ? "bg-pine-soft/50 text-pine border-[#c3dad2]"
                                                : "bg-surface text-ink-secondary border-hairline"
                                            }`}
                                          >
                                            {pf.uploaded ? (
                                              <Check className="w-3 h-3 shrink-0" />
                                            ) : (
                                              <Upload className="w-3 h-3 shrink-0 text-pine" />
                                            )}
                                            {pf.shortLabel} ({pf.producerLabel})
                                          </span>
                                        ))}
                                        {ms.providerCustomItems.map((pci) => (
                                          <span
                                            key={pci.id}
                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
                                              pci.uploaded
                                                ? "bg-pine-soft/50 text-pine border-[#c3dad2]"
                                                : "bg-surface text-ink-secondary border-hairline"
                                            }`}
                                          >
                                            {pci.uploaded ? (
                                              <Check className="w-3 h-3 shrink-0" />
                                            ) : (
                                              <Upload className="w-3 h-3 shrink-0 text-pine" />
                                            )}
                                            {pci.title}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {ms.notNeededLabels.length > 0 && (
                                <div className="px-3.5 py-2 border-t border-hairline/70 bg-surface/60 text-[11px] text-ink-muted flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono uppercase text-[10px]">
                                    Marked Not Needed:
                                  </span>
                                  <span>{ms.notNeededLabels.join(", ")}</span>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Discipline-Filtered Relevant Information Package from Project Owner */}
                  {(() => {
                    const docs = opp.relevantDocuments ?? [];
                    const lockedCount = opp.lockedDocumentCount ?? 0;
                    const readyDocs = docs.filter((d) => d.status !== "REQUESTED").length;
                    const isDocsExpanded = expandedDocsReqId === opp.requirement.id;
                    const disciplineLabel =
                      SERVICE_CATEGORIES[opp.requirement.category as ServiceCategory]?.shortLabel ??
                      opp.requirement.category;

                    if (lockedCount > 0 && docs.length === 0) {
                      return (
                        <div className="border-t border-hairline bg-canvas/70 px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-2 text-ink-secondary">
                            <Lock className="w-3.5 h-3.5 text-brass shrink-0" />
                            <span>
                              <strong className="text-ink">{lockedCount} confidential {disciplineLabel} file{lockedCount === 1 ? "" : "s"}</strong>{" "}
                              locked by Building Owner —{" "}
                              {pm?.requestStatus === "PENDING"
                                ? "awaiting owner approval of your information request."
                                : "request project info to unlock deal files."}
                            </span>
                          </span>
                          {pm?.requestStatus !== "PENDING" && (
                            <button
                              type="button"
                              disabled={requestingAccessProjectId === opp.project.id}
                              onClick={() =>
                                requestProjectInfoAccess(opp.project.id, opp.requirement.category)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
                            >
                              <Lock className="w-3 h-3" />
                              Request Project Info
                            </button>
                          )}
                        </div>
                      );
                    }

                    const isProviderUploadedDoc = (doc: SerializedProjectDocument) =>
                      doc.uploadedByRole === "SERVICE_PROVIDER" ||
                      Boolean(doc.sourceCategory) ||
                      isServiceProviderUploadDoc(doc.docType);

                    const ownerSharedDocs = docs.filter((d) => !isProviderUploadedDoc(d));
                    const partySharedDocs = docs.filter((d) => isProviderUploadedDoc(d));

                    const renderSharedDocCard = (doc: SerializedProjectDocument) => {
                      const typeMeta = DOCUMENT_TYPE_MAP[doc.docType as DocumentType];
                      const autoCats = parseJsonArray(doc.autoRoutedTo);
                      const currentVersion = doc.versionNumber ?? 1;
                      const priorVersions = (doc.versions ?? []).filter(
                        (v) => v.versionNumber !== currentVersion
                      );
                      const producerCat =
                        doc.sourceCategory ||
                        SERVICE_PROVIDER_DELIVERABLE_DOC_TYPES[doc.docType as DocumentType] ||
                        null;
                      const producerLabel = producerCat
                        ? SERVICE_CATEGORIES[producerCat as ServiceCategory]?.shortLabel ??
                          producerCat
                        : doc.uploadedByRole === "PROPERTY_MANAGER"
                          ? "Property Manager"
                          : doc.uploadedByRole === "SERVICE_PROVIDER"
                            ? doc.uploadedBy || "Service Provider"
                            : "Project Owner";

                      return (
                        <div
                          key={doc.id}
                          className="p-3.5 rounded-lg bg-surface border border-hairline space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-mono uppercase tracking-wider text-pine font-medium">
                                {typeMeta?.shortLabel ?? doc.docType}
                              </span>
                              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-pine-soft text-pine">
                                v{currentVersion}
                              </span>
                              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-subtle text-ink-secondary">
                                From {producerLabel}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {autoCats.length > 0 && (
                                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-pine-soft text-pine">
                                  Shared by Owner Rules
                                </span>
                              )}
                              <StatusBadge status={doc.status} />
                            </div>
                          </div>
                          <p className="text-xs font-semibold text-ink">{doc.title}</p>
                          {doc.latestChangeNote && (
                            <p className="text-[11px] text-ink-muted">
                              <span className="font-mono text-pine font-medium">
                                v{currentVersion}:
                              </span>{" "}
                              {doc.latestChangeNote}
                            </p>
                          )}
                          <p className="text-[11px] text-ink-secondary leading-relaxed">
                            {doc.summaryData}
                          </p>
                          {doc.fileName && (
                            <div className="pt-1 flex items-center gap-2">
                              {doc.fileUrl && doc.allowDownload !== false ? (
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
                                  {doc.allowDownload === false ? (
                                    <Lock className="w-3 h-3 text-brass" />
                                  ) : (
                                    <FileText className="w-3 h-3 text-pine" />
                                  )}
                                  {doc.fileName}
                                  {doc.allowDownload === false && " (View-Only)"}
                                </span>
                              )}
                            </div>
                          )}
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
                    };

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
                              Shared Project &amp; Party Uploads for {disciplineLabel} ({readyDocs} of{" "}
                              {docs.length} available)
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
                          <div className="px-5 pb-4 space-y-3.5">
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
                                No project documents shared for {disciplineLabel} under current
                                Project Owner permissions yet. Use &ldquo;Select &amp; Send Required
                                Items&rdquo; or &ldquo;Request Info from Owner&rdquo; above.
                              </p>
                            ) : (
                              <div className="space-y-4">
                                {/* Section 1: Project Owner & Property Manager Uploads */}
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
                                    <span className="font-semibold text-brass">
                                      1. Project Owner &amp; Property Manager Uploads
                                    </span>
                                    <span className="text-ink-muted">
                                      {ownerSharedDocs.length}{" "}
                                      {ownerSharedDocs.length === 1 ? "file" : "files"}
                                    </span>
                                  </div>
                                  {ownerSharedDocs.length === 0 ? (
                                    <p className="text-[11px] text-ink-muted italic">
                                      No owner uploads shared for {disciplineLabel} yet.
                                    </p>
                                  ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                      {ownerSharedDocs.map(renderSharedDocCard)}
                                    </div>
                                  )}
                                </div>

                                {/* Section 2: Service Provider Uploads Permitted by Project Owner */}
                                <div className="space-y-2 pt-2 border-t border-hairline/70">
                                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
                                    <span className="font-semibold text-pine">
                                      2. Service Provider Uploads (Permitted by Owner)
                                    </span>
                                    <span className="text-ink-muted">
                                      {partySharedDocs.length}{" "}
                                      {partySharedDocs.length === 1 ? "file" : "files"}
                                    </span>
                                  </div>
                                  {partySharedDocs.length === 0 ? (
                                    <p className="text-[11px] text-ink-muted italic">
                                      No specialist uploads (such as commitment letters, appraisals,
                                      zoning notes, or ESA reports) shared with {disciplineLabel} yet.
                                    </p>
                                  ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                      {partySharedDocs.map(renderSharedDocCard)}
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Inter-Party Connected Network: Peer Requests, Contact & Auto-Routed Deliverables */}
                  {(() => {
                    const parties = opp.relatedParties ?? [];
                    const interItems = opp.interPartyRequests ?? [];
                    const isNetExpanded = expandedNetworkReqId === opp.requirement.id;
                    const visMode = opp.project.partyVisibilityMode || "CONNECTED";
                    const primaryDeliv = provider
                      ? getPrimaryDeliverableForCategory(provider.category)
                      : null;

                    return (
                      <div className="border-t border-hairline bg-surface">
                        <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedNetworkReqId(isNetExpanded ? null : opp.requirement.id)
                            }
                            className="inline-flex items-center gap-2 text-xs font-semibold text-ink hover:text-pine transition-colors"
                          >
                            <Network className="w-4 h-4 text-pine" />
                            <span>
                              Inter-Party Network & Deliverables (
                              {visMode === "CONNECTED"
                                ? `${parties.length} related parties`
                                : visMode === "PM_MEDIATED"
                                  ? "PM-Mediated"
                                  : "Blind Mode"}
                              {interItems.length > 0 ? ` · ${interItems.length} exchanges` : ""})
                            </span>
                            {isNetExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-ink-muted" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-ink-muted" />
                            )}
                          </button>

                          {primaryDeliv && (
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedNetworkReqId(opp.requirement.id);
                                setDeliverableReqId(
                                  deliverableReqId === opp.requirement.id
                                    ? null
                                    : opp.requirement.id
                                );
                                setDeliverableTitle(`${primaryDeliv.label} — ${opp.project.name}`);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded bg-pine-soft text-pine hover:bg-[#dcebe6] transition-colors"
                            >
                              <Share2 className="w-3 h-3" />
                              Post {primaryDeliv.label.split("&")[0].trim()}
                            </button>
                          )}
                        </div>

                        {isNetExpanded && (
                          <div className="px-5 pb-5 space-y-4">
                            {networkBanner && (
                              <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-pine-soft text-pine text-xs font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>{networkBanner}</span>
                              </div>
                            )}

                            {/* Post Deliverable with Live Auto-Routing Preview */}
                            {deliverableReqId === opp.requirement.id && primaryDeliv && (
                              <form
                                onSubmit={(e) => handlePublishDeliverable(e, opp)}
                                className="p-4 rounded-lg bg-canvas border border-pine/30 space-y-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-xs font-semibold text-ink">
                                    Post Deliverable: {primaryDeliv.label}
                                  </p>
                                  {opp.project.autoRouteDeliverables !== false && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-pine-soft text-pine">
                                      <ArrowRight className="w-3 h-3" />
                                      Auto-routes to {formatCategoryNames(primaryDeliv.autoRoutesTo)}
                                    </span>
                                  )}
                                </div>
                                <input
                                  required
                                  type="text"
                                  value={deliverableTitle}
                                  onChange={(e) => setDeliverableTitle(e.target.value)}
                                  placeholder="Deliverable title..."
                                  className="w-full px-3 py-1.5 text-xs rounded-md border border-hairline bg-surface text-ink"
                                />
                                <textarea
                                  required
                                  rows={2}
                                  value={deliverableSummary}
                                  onChange={(e) => setDeliverableSummary(e.target.value)}
                                  placeholder="Key conclusions, approval notes, reliance wording, or valuation / cost numbers..."
                                  className="w-full px-3 py-1.5 text-xs rounded-md border border-hairline bg-surface text-ink"
                                />
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-dashed border-border-strong bg-surface text-[11px] text-ink-secondary cursor-pointer hover:border-pine">
                                    <Upload className="w-3.5 h-3.5 text-pine" />
                                    <span>{deliverableFile ? deliverableFile.name : "Attach PDF / Report (optional)"}</span>
                                    <input
                                      type="file"
                                      className="hidden"
                                      onChange={(e) => setDeliverableFile(e.target.files?.[0] ?? null)}
                                    />
                                  </label>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setDeliverableReqId(null)}
                                      className="px-2.5 py-1 text-xs text-ink-secondary"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={postingDeliverable}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                                    >
                                      <Share2 className="w-3 h-3" />
                                      {postingDeliverable ? "Routing..." : "Publish & Auto-Route"}
                                    </button>
                                  </div>
                                </div>
                              </form>
                            )}

                            {/* Related Parties Roster (Respecting Owner Privacy Mode) */}
                            {visMode === "CONNECTED" ? (
                              <div className="space-y-2">
                                <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                                  Related Parties on This Property (Owner Allowed Direct Coordination)
                                </p>
                                {parties.length === 0 ? (
                                  <p className="text-xs text-ink-muted">
                                    No other providers invited on this property yet.
                                  </p>
                                ) : (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    {parties.map((party) => (
                                      <div
                                        key={party.providerId || party.firmName}
                                        className="p-3 rounded-lg bg-canvas border border-hairline flex items-center justify-between gap-2"
                                      >
                                        <div className="min-w-0">
                                          <p className="text-xs font-semibold text-ink truncate">
                                            {party.firmName}
                                          </p>
                                          <p className="text-[11px] text-ink-muted truncate">
                                            {party.categoryLabel}
                                            {party.contactName ? ` · ${party.contactName}` : ""}
                                          </p>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                          {opp.project.allowCrossProviderRequests !== false && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setPeerTarget({
                                                  reqId: opp.requirement.id,
                                                  projectId: opp.project.id,
                                                  party,
                                                  mode: "DOCUMENT_REQUEST",
                                                });
                                                setPeerSubject(
                                                  `Request for ${party.categoryLabel} deliverable`
                                                );
                                              }}
                                              className="px-2 py-1 rounded text-[11px] font-medium bg-surface border border-hairline text-ink hover:border-pine"
                                            >
                                              Request Item
                                            </button>
                                          )}
                                          {opp.project.allowInterPartyContact !== false && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setPeerTarget({
                                                  reqId: opp.requirement.id,
                                                  projectId: opp.project.id,
                                                  party,
                                                  mode: "MESSAGE",
                                                });
                                                setPeerSubject(`Coordination — ${opp.project.name}`);
                                              }}
                                              className="p-1 rounded bg-surface border border-hairline text-ink-secondary hover:text-pine"
                                              title={`Message ${party.firmName}`}
                                            >
                                              <Mail className="w-3 h-3" />
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="p-3.5 rounded-lg bg-canvas border border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-start gap-2.5 text-xs">
                                  <EyeOff className="w-4 h-4 text-brass shrink-0 mt-0.5" />
                                  <div>
                                    <p className="font-semibold text-ink">
                                      Owner Privacy Setting:{" "}
                                      {visMode === "PM_MEDIATED"
                                        ? "Property Manager Mediated"
                                        : "Private / Blind Roster"}
                                    </p>
                                    <p className="text-ink-secondary mt-0.5">
                                      Other service providers on this property are hidden by the Owner. Any cross-party item request will be routed confidentially through{" "}
                                      {visMode === "PM_MEDIATED" && opp.project.propertyManagerName
                                        ? opp.project.propertyManagerName
                                        : opp.project.sponsorName}
                                      .
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPeerTarget({
                                      reqId: opp.requirement.id,
                                      projectId: opp.project.id,
                                      party: parties[0] ?? null,
                                      mode: "DOCUMENT_REQUEST",
                                    });
                                    setPeerSubject(`Confidential Request — ${opp.project.name}`);
                                  }}
                                  className="px-3 py-1.5 rounded text-xs font-semibold bg-surface border border-hairline text-ink hover:border-pine shrink-0"
                                >
                                  Request via {visMode === "PM_MEDIATED" ? "PM" : "Owner"}
                                </button>
                              </div>
                            )}

                            {/* Inline Peer Request / Message Form */}
                            {peerTarget && peerTarget.reqId === opp.requirement.id && (
                              <form
                                onSubmit={handleSendPeerRequest}
                                className="p-3.5 rounded-lg bg-canvas border border-pine/30 space-y-2.5"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-ink">
                                    {peerTarget.mode === "DOCUMENT_REQUEST"
                                      ? "Request Item from"
                                      : "Message"}{" "}
                                    <span className="text-pine">
                                      {peerTarget.party?.firmName ?? opp.project.sponsorName}
                                    </span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setPeerTarget(null)}
                                    className="text-ink-muted hover:text-ink"
                                  >
                                    Close
                                  </button>
                                </div>
                                <input
                                  required
                                  type="text"
                                  value={peerSubject}
                                  onChange={(e) => setPeerSubject(e.target.value)}
                                  placeholder="Subject..."
                                  className="w-full px-3 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                                />
                                <textarea
                                  required
                                  rows={2}
                                  value={peerDetails}
                                  onChange={(e) => setPeerDetails(e.target.value)}
                                  placeholder="Specify the report, reliance wording, or clarification needed..."
                                  className="w-full px-3 py-1.5 text-xs rounded border border-hairline bg-surface text-ink"
                                />
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="submit"
                                    disabled={sendingPeer}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                                  >
                                    <Send className="w-3 h-3" />
                                    {sendingPeer ? "Sending..." : "Send Request"}
                                  </button>
                                </div>
                              </form>
                            )}

                            {/* Relevant Inter-Party Exchanges & Auto-Routed Reports */}
                            {interItems.length > 0 && (
                              <div className="space-y-2">
                                <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                                  Inter-Party Requests & Auto-Routed Reports ({interItems.length})
                                </p>
                                <div className="space-y-2">
                                  {interItems.map((item) => {
                                    const autoCats = parseJsonArray(item.autoRoutedCategories);
                                    return (
                                      <div
                                        key={item.id}
                                        className={`p-3 rounded-lg border text-xs space-y-1 ${
                                          item.requestType === "DELIVERABLE_HANDOFF"
                                            ? "bg-pine-soft/35 border-pine/25"
                                            : "bg-canvas border-hairline"
                                        }`}
                                      >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <span className="font-semibold text-ink">
                                            {item.fromName} →{" "}
                                            <span className="text-pine">{item.toName}</span>
                                          </span>
                                          <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-surface border border-hairline text-ink-secondary">
                                            {item.status.replaceAll("_", " ")}
                                          </span>
                                        </div>
                                        <p className="font-semibold text-ink">{item.subject}</p>
                                        <p className="text-ink-secondary">{item.details}</p>
                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                          {autoCats.length > 0 ? (
                                            <span className="text-[11px] font-medium text-pine">
                                              Auto-routed → {formatCategoryNames(autoCats)}
                                            </span>
                                          ) : (
                                            <span className="text-[11px] text-ink-muted">
                                              {formatDate(item.createdAt)}
                                            </span>
                                          )}
                                          {item.status !== "FULFILLED" && (
                                            <button
                                              type="button"
                                              onClick={() => handleFulfillPeerRequest(item.id)}
                                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline"
                                            >
                                              <CheckCircle2 className="w-3 h-3" />
                                              Mark Fulfilled
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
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
