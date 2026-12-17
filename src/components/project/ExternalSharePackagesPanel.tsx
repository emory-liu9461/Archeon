"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderLock,
  Landmark,
  Mail,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LIST,
  formatDate,
  parseJsonArray,
  type ServiceCategory,
} from "@/lib/constants";
import { DOCUMENT_TYPE_MAP, type DocumentType } from "@/lib/information-exchange";
import { CONSULTANT_PLAYBOOK } from "@/lib/consultant-playbook";
import { getPrimaryDeliverableForCategory } from "@/lib/interparty-routing";
import type {
  ExternalPackageRequestedItem,
  SerializedExternalSharePackage,
  SerializedProject,
} from "./types";

export interface ExternalPackagePrefill {
  requirementId?: string;
  recipientRole: ServiceCategory;
  recipientFirm?: string;
  recipientName?: string;
  recipientEmail?: string;
}

interface ExternalSharePackagesPanelProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
  prefill?: ExternalPackagePrefill | null;
  onConsumePrefill?: () => void;
}

function getDefaultRequestedItemsForRole(role: ServiceCategory): {
  id: string;
  title: string;
  docType: DocumentType;
  notes: string;
}[] {
  const primary = getPrimaryDeliverableForCategory(role);
  const playbook = CONSULTANT_PLAYBOOK[role];
  const items: { id: string; title: string; docType: DocumentType; notes: string }[] = [
    {
      id: `def-0`,
      title: primary.label,
      docType: primary.docType,
      notes: "Upload final PDF directly into our Project Vault",
    },
  ];
  if (playbook?.standardDeliverables?.[1]) {
    items.push({
      id: `def-1`,
      title: playbook.standardDeliverables[1],
      docType: primary.docType,
      notes: "",
    });
  }
  return items;
}

export function ExternalSharePackagesPanel({
  project,
  onRefresh,
  prefill,
  onConsumePrefill,
}: ExternalSharePackagesPanelProps) {
  const packages = project.externalSharePackages ?? [];
  const availableDocs = useMemo(
    () => (project.documents ?? []).filter((d) => d.status !== "REQUESTED"),
    [project.documents]
  );
  const hasGuarantors = (project.projectGuarantors?.length ?? 0) > 0;

  const [showBuilder, setShowBuilder] = useState(false);
  const [requirementId, setRequirementId] = useState<string | null>(null);
  const [recipientRole, setRecipientRole] = useState<ServiceCategory>("LENDER");
  const [recipientFirm, setRecipientFirm] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [packageTitle, setPackageTitle] = useState(
    `${project.name} — Financing & Document Request Package`
  );
  const [message, setMessage] = useState("");
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [requestedItems, setRequestedItems] = useState<
    { id: string; title: string; docType?: string; notes: string }[]
  >(() => getDefaultRequestedItemsForRole("LENDER"));
  const [newReqTitle, setNewReqTitle] = useState("");
  const [newReqNotes, setNewReqNotes] = useState("");
  const [allowExternalUploads, setAllowExternalUploads] = useState(true);
  const [includeGuarantors, setIncludeGuarantors] = useState(hasGuarantors);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const selectRecommendedDocsForRole = (role: ServiceCategory) => {
    const matching = availableDocs
      .filter((d) => {
        if (d.accessScope === "OWNER_ONLY") return false;
        const cats = parseJsonArray(d.relevantCategories);
        return cats.includes(role);
      })
      .map((d) => d.id);
    setSelectedDocIds(matching.length > 0 ? matching : availableDocs.slice(0, 4).map((d) => d.id));
  };

  function handleRoleChange(nextRole: ServiceCategory) {
    setRecipientRole(nextRole);
    const label = SERVICE_CATEGORIES[nextRole]?.shortLabel ?? nextRole;
    setPackageTitle(`${project.name} — ${label} Document & Request Package`);
    setRequestedItems(getDefaultRequestedItemsForRole(nextRole));
    selectRecommendedDocsForRole(nextRole);
    setIncludeGuarantors(
      hasGuarantors &&
        (nextRole === "LENDER" ||
          nextRole === "MORTGAGE_BROKER" ||
          nextRole === "EQUITY_RAISER")
    );
  }

  // Handle prefill intent from Consultants & Progress tab
  useEffect(() => {
    if (!prefill) return;
    setShowBuilder(true);
    setRequirementId(prefill.requirementId ?? null);
    setRecipientRole(prefill.recipientRole);
    setRecipientFirm(prefill.recipientFirm ?? "");
    setRecipientName(prefill.recipientName ?? "");
    setRecipientEmail(prefill.recipientEmail ?? "");
    const label = SERVICE_CATEGORIES[prefill.recipientRole]?.shortLabel ?? prefill.recipientRole;
    setPackageTitle(`${project.name} — ${label} Document & Request Package`);
    setRequestedItems(getDefaultRequestedItemsForRole(prefill.recipientRole));
    const matching = availableDocs
      .filter((d) => {
        if (d.accessScope === "OWNER_ONLY") return false;
        return parseJsonArray(d.relevantCategories).includes(prefill.recipientRole);
      })
      .map((d) => d.id);
    setSelectedDocIds(matching.length > 0 ? matching : availableDocs.slice(0, 4).map((d) => d.id));
    setIncludeGuarantors(
      hasGuarantors &&
        (prefill.recipientRole === "LENDER" ||
          prefill.recipientRole === "MORTGAGE_BROKER" ||
          prefill.recipientRole === "EQUITY_RAISER")
    );
    onConsumePrefill?.();
  }, [prefill, project.name, availableDocs, hasGuarantors, onConsumePrefill]);

  function openFreshBuilder() {
    if (showBuilder) {
      setShowBuilder(false);
      return;
    }
    setRequirementId(null);
    setRecipientFirm("");
    setRecipientName("");
    setRecipientEmail("");
    setMessage("");
    setErrorMsg(null);
    handleRoleChange("LENDER");
    setShowBuilder(true);
  }

  function toggleDoc(docId: string) {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  }

  function addRequestedItem() {
    const cleaned = newReqTitle.trim();
    if (!cleaned) return;
    setRequestedItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}-${prev.length}`,
        title: cleaned,
        docType: getPrimaryDeliverableForCategory(recipientRole).docType,
        notes: newReqNotes.trim(),
      },
    ]);
    setNewReqTitle("");
    setNewReqNotes("");
  }

  async function handleCreatePackage(e: React.FormEvent) {
    e.preventDefault();
    if (!recipientFirm.trim() || !recipientEmail.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/share-packages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requirementId,
          recipientRole,
          recipientFirm: recipientFirm.trim(),
          recipientName: recipientName.trim() || undefined,
          recipientEmail: recipientEmail.trim(),
          packageTitle: packageTitle.trim(),
          message: message.trim() || undefined,
          sharedDocumentIds: selectedDocIds,
          requestedItems: requestedItems.map((it) => ({
            id: it.id,
            title: it.title,
            docType: it.docType,
            notes: it.notes || undefined,
          })),
          allowExternalUploads,
          includeGuarantors,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Could not create external package.");
        return;
      }
      setShowBuilder(false);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function copyShareUrl(token: string) {
    const url = `${window.location.origin}/share/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      setTimeout(() => setCopiedToken((curr) => (curr === token ? null : curr)), 2200);
    } catch {
      window.prompt("Copy this secure external package link:", url);
    }
  }

  function buildMailtoHref(pkg: SerializedExternalSharePackage): string {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/share/${pkg.token}`;
    let items: ExternalPackageRequestedItem[] = [];
    try {
      const parsed = JSON.parse(pkg.requestedItems);
      if (Array.isArray(parsed)) items = parsed;
    } catch {
      items = [];
    }
    const bodyLines = [
      `Hi ${pkg.recipientName || pkg.recipientFirm},`,
      "",
      `I have shared a secure Archeon deal package for ${project.name} (${project.city}, ${project.region}). No Archeon account is required.`,
      "",
      `Secure Package Link: ${url}`,
      "",
      ...(items.length > 0
        ? [
            "Requested documents you can upload directly through the link:",
            ...items.map((it) => `- ${it.title}`),
            "",
          ]
        : []),
      `Best regards,`,
      `${project.sponsorContact} (${project.sponsorName})`,
    ];
    return `mailto:${encodeURIComponent(pkg.recipientEmail)}?subject=${encodeURIComponent(
      pkg.packageTitle
    )}&body=${encodeURIComponent(bodyLines.join("\n"))}`;
  }

  async function handleRevokeToggle(pkg: SerializedExternalSharePackage) {
    setBusyId(pkg.id);
    try {
      await fetch(`/api/share-packages/${pkg.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: pkg.status === "REVOKED" ? "SENT" : "REVOKED",
        }),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeletePackage(pkgId: string) {
    setBusyId(pkgId);
    try {
      await fetch(`/api/share-packages/${pkgId}`, { method: "DELETE" });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="arch-card rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            Off-Platform Lenders &amp; External Consultants
          </p>
          <h3 className="text-base font-semibold text-ink mt-0.5">
            Send Document &amp; Request Packages to Anyone (No Archeon Account Needed)
          </h3>
          <p className="text-xs text-ink-secondary mt-0.5">
            Share selected Vault files with off-platform banks, lawyers, or appraisers via a secure
            link — any documents they upload land straight back in your Project Vault.
          </p>
        </div>

        <button
          type="button"
          onClick={openFreshBuilder}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover shadow-xs shrink-0 self-start sm:self-auto"
        >
          {showBuilder ? <X className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
          {showBuilder ? "Close Builder" : "Send External Package"}
        </button>
      </div>

      {/* External Package & Request Builder Form */}
      {showBuilder && (
        <form
          onSubmit={handleCreatePackage}
          className="p-4 rounded-lg bg-canvas border border-pine/40 space-y-4 text-xs"
        >
          {errorMsg && (
            <div className="p-2.5 rounded bg-[#fdecea] border border-[#f5c2bc] text-[#a63a2b]">
              {errorMsg}
            </div>
          )}

          {/* Recipient Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Consultant / Party Role
              </label>
              <select
                value={recipientRole}
                onChange={(e) => handleRoleChange(e.target.value as ServiceCategory)}
                className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface text-ink"
              >
                {SERVICE_CATEGORY_LIST.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.shortLabel}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Firm / Lender Name *
              </label>
              <input
                required
                value={recipientFirm}
                onChange={(e) => setRecipientFirm(e.target.value)}
                placeholder="e.g., RBC Real Estate Markets"
                className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Contact Name
              </label>
              <input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g., David Chen, VP Lending"
                className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Recipient Email *
              </label>
              <input
                required
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="contact@bank.ca"
                className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface text-ink"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Package Title *
              </label>
              <input
                required
                value={packageTitle}
                onChange={(e) => setPackageTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Cover Message (optional)
              </label>
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="e.g., Please review our underwriting package and upload your commitment letter."
                className="w-full px-2.5 py-1.5 rounded border border-hairline bg-surface text-ink"
              />
            </div>
          </div>

          {/* 1. Select Vault Files to Share */}
          <div className="space-y-2 pt-2 border-t border-hairline">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10px] font-mono uppercase tracking-wider font-semibold text-brass">
                1. Select Vault Files to Include in Package ({selectedDocIds.length}/
                {availableDocs.length})
              </p>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSelectedDocIds(availableDocs.map((d) => d.id))}
                  className="text-pine hover:underline"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDocIds([])}
                  className="text-ink-muted hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>

            {availableDocs.length === 0 ? (
              <p className="text-[11px] text-ink-muted italic">
                No uploaded files in the Vault yet — you can still send a document request link so
                they can upload their deliverables directly to your Vault.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                {availableDocs.map((doc) => {
                  const checked = selectedDocIds.includes(doc.id);
                  const meta = DOCUMENT_TYPE_MAP[doc.docType as DocumentType];
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => toggleDoc(doc.id)}
                      className={`text-left p-2 rounded border flex items-start gap-2 transition-colors ${
                        checked
                          ? "bg-pine-soft/45 border-pine/60 text-ink"
                          : "bg-surface border-hairline text-ink-secondary hover:border-border-strong"
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                          checked
                            ? "bg-pine border-pine text-white"
                            : "bg-canvas border-border-strong"
                        }`}
                      >
                        {checked && <Check className="w-2.5 h-2.5" />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold truncate">{doc.title}</p>
                        <p className="text-[10px] text-ink-muted truncate">
                          {meta?.shortLabel ?? doc.docType}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {hasGuarantors && (
              <label className="inline-flex items-center gap-2 text-[11px] text-ink font-medium pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeGuarantors}
                  onChange={(e) => setIncludeGuarantors(e.target.checked)}
                  className="rounded border-hairline text-pine"
                />
                <Landmark className="w-3.5 h-3.5 text-pine" />
                Attach project&apos;s saved Guarantor &amp; Sponsor Profiles (
                {project.projectGuarantors?.length})
              </label>
            )}
          </div>

          {/* 2. Documents Requested Back from External Consultant */}
          <div className="space-y-2 pt-2 border-t border-hairline">
            <p className="text-[10px] font-mono uppercase tracking-wider font-semibold text-pine">
              2. Documents Requested Back from {recipientFirm || "External Party"} (They Upload
              Directly to Your Vault)
            </p>

            {requestedItems.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {requestedItems.map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-surface border border-hairline text-[11px] text-ink"
                  >
                    <FolderLock className="w-3 h-3 text-pine shrink-0" />
                    <span className="font-medium">{item.title}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setRequestedItems((prev) => prev.filter((x) => x.id !== item.id))
                      }
                      className="text-ink-muted hover:text-[#a63a2b]"
                      aria-label={`Remove ${item.title}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                value={newReqTitle}
                onChange={(e) => setNewReqTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addRequestedItem();
                  }
                }}
                placeholder="Add requested deliverable (e.g., Signed Financing Commitment Letter)"
                className="sm:col-span-6 px-2.5 py-1.5 rounded border border-hairline bg-surface text-ink"
              />
              <input
                value={newReqNotes}
                onChange={(e) => setNewReqNotes(e.target.value)}
                placeholder="Optional instructions or due date..."
                className="sm:col-span-4 px-2.5 py-1.5 rounded border border-hairline bg-surface text-ink"
              />
              <button
                type="button"
                disabled={!newReqTitle.trim()}
                onClick={addRequestedItem}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded bg-subtle text-ink font-semibold hover:bg-pine hover:text-white disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Item
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-[11px] text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={allowExternalUploads}
                onChange={(e) => setAllowExternalUploads(e.target.checked)}
                className="rounded border-hairline text-pine"
              />
              Allow external recipient to upload files straight into my Project Vault (no login)
            </label>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="px-3 py-1.5 text-xs text-ink-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !recipientFirm.trim() || !recipientEmail.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                {saving ? "Generating Link..." : "Create & Send Package Link"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Sent External Packages Tracker */}
      {packages.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-hairline">
          <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
            Active External Packages &amp; File Requests ({packages.length})
          </p>
          <div className="space-y-2">
            {packages.map((pkg) => {
              const sharedIds = parseJsonArray(pkg.sharedDocumentIds);
              let reqItems: ExternalPackageRequestedItem[] = [];
              try {
                const parsed = JSON.parse(pkg.requestedItems);
                if (Array.isArray(parsed)) reqItems = parsed;
              } catch {
                reqItems = [];
              }
              const uploadedCount = reqItems.filter((i) => i.status === "UPLOADED").length;
              const roleLabel =
                SERVICE_CATEGORIES[pkg.recipientRole as ServiceCategory]?.shortLabel ??
                pkg.recipientRole;
              const isRevoked = pkg.status === "REVOKED";

              return (
                <div
                  key={pkg.id}
                  className={`p-3.5 rounded-lg border space-y-2 text-xs ${
                    isRevoked
                      ? "bg-canvas/50 border-hairline opacity-65"
                      : "bg-canvas border-hairline"
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{pkg.recipientFirm}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-subtle text-ink-secondary">
                          {roleLabel} · External
                        </span>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                            pkg.status === "COMPLETED"
                              ? "bg-pine text-white"
                              : pkg.status === "REVOKED"
                                ? "bg-subtle text-ink-muted"
                                : pkg.status === "PARTIAL" || pkg.status === "VIEWED"
                                  ? "bg-pine-soft text-pine"
                                  : "bg-brass-soft text-brass"
                          }`}
                        >
                          {pkg.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-secondary truncate">
                        {pkg.packageTitle} · To: {pkg.recipientName ? `${pkg.recipientName} (` : ""}
                        {pkg.recipientEmail}
                        {pkg.recipientName ? ")" : ""} · Shared {sharedIds.length} files · Sent{" "}
                        {formatDate(pkg.sentAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyShareUrl(pkg.token)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-surface border border-hairline text-ink hover:border-pine hover:text-pine"
                      >
                        {copiedToken === pkg.token ? (
                          <Check className="w-3 h-3 text-pine" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedToken === pkg.token ? "Copied!" : "Copy Link"}
                      </button>

                      <a
                        href={buildMailtoHref(pkg)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-surface border border-hairline text-ink hover:border-pine hover:text-pine"
                      >
                        <Mail className="w-3 h-3" />
                        Email
                      </a>

                      <Link
                        href={`/share/${pkg.token}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-pine-soft text-pine hover:bg-[#dcebe6]"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Open Portal
                      </Link>

                      <button
                        type="button"
                        disabled={busyId === pkg.id}
                        onClick={() => handleRevokeToggle(pkg)}
                        className="px-2 py-1 rounded text-[11px] text-ink-muted hover:text-ink border border-transparent hover:border-hairline"
                      >
                        {isRevoked ? "Restore" : "Revoke"}
                      </button>

                      <button
                        type="button"
                        disabled={busyId === pkg.id}
                        onClick={() => handleDeletePackage(pkg.id)}
                        className="p-1 text-ink-muted hover:text-[#a63a2b]"
                        title="Delete package record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {reqItems.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-hairline/60">
                      <span className="text-[10px] font-mono uppercase text-ink-muted">
                        Requested ({uploadedCount}/{reqItems.length} uploaded):
                      </span>
                      {reqItems.map((it) => (
                        <span
                          key={it.id}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
                            it.status === "UPLOADED"
                              ? "bg-pine-soft/70 text-pine border-[#c3dad2]"
                              : "bg-surface text-brass border-[#e4d3b3]"
                          }`}
                        >
                          {it.status === "UPLOADED" ? (
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                          ) : (
                            <FolderLock className="w-3 h-3 shrink-0" />
                          )}
                          {it.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
