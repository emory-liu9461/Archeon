"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, FileSignature, ShieldCheck, X } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/constants";
import { buildProviderFeeAgreementTerms } from "@/lib/monetization";

export interface SerializedProviderFeeAgreement {
  id: string;
  providerId: string;
  agreementVersion: string;
  signedByName: string;
  signedByTitle: string;
  signedByEmail: string;
  firmName: string;
  agreedIntroFeeCad: number;
  agreedAwardFeeCad: number;
  nonCircumventionMonths: number;
  acceptedOffPlatformClause: boolean;
  ipAddress: string | null;
  signedAt: string;
}

interface ProviderFeeAgreementModalProps {
  provider: {
    id: string;
    name: string;
    category: string;
    contactName: string;
    contactTitle: string;
    contactEmail: string;
    feeAgreement?: SerializedProviderFeeAgreement | null;
  };
  onClose: () => void;
  onSigned: (agreement: SerializedProviderFeeAgreement) => Promise<void> | void;
}

export function ProviderFeeAgreementModal({
  provider,
  onClose,
  onSigned,
}: ProviderFeeAgreementModalProps) {
  const existing = provider.feeAgreement ?? null;
  const terms = buildProviderFeeAgreementTerms({
    firmName: provider.name,
    serviceCategory: provider.category,
  });

  const [signedByName, setSignedByName] = useState(
    existing?.signedByName || provider.contactName || ""
  );
  const [signedByTitle, setSignedByTitle] = useState(
    existing?.signedByTitle || provider.contactTitle || "Principal / Partner"
  );
  const [signedByEmail, setSignedByEmail] = useState(
    existing?.signedByEmail || provider.contactEmail || ""
  );
  const [acceptedTerms, setAcceptedTerms] = useState(Boolean(existing));
  const [acceptedOffPlatform, setAcceptedOffPlatform] = useState(Boolean(existing));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSign(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/providers/${provider.id}/fee-agreement`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signedByName,
          signedByTitle,
          signedByEmail,
          acceptedTerms,
          acceptedOffPlatformClause: acceptedOffPlatform,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to sign agreement");
      }
      await onSigned(data.agreement);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign agreement");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Service Provider Fee & Non-Circumvention Agreement"
    >
      <div className="bg-surface border border-hairline rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="sticky top-0 bg-surface border-b border-hairline px-6 py-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-pine-soft text-pine font-semibold">
                <FileSignature className="w-3 h-3" />
                Master Provider Contract · {terms.version}
              </span>
              <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-brass-soft text-brass font-semibold">
                Required Prior to Bidding
              </span>
            </div>
            <h2 className="text-lg font-semibold text-ink">
              Archeon Service Provider Fee &amp; Non-Circumvention Agreement
            </h2>
            <p className="text-xs text-ink-secondary">
              Firm: <strong className="text-ink">{provider.name}</strong> · Intro Fee:{" "}
              <strong className="font-mono text-ink">
                {formatCurrency(terms.introFeeCad, "CAD")}
              </strong>{" "}
              · Client Engagement Fee:{" "}
              <strong className="font-mono text-pine">
                {formatCurrency(terms.awardFeeCad, "CAD")}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-subtle"
            aria-label="Close agreement modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {existing && (
            <div className="rounded-lg bg-pine-soft border border-pine/25 p-3.5 text-xs text-pine flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  Agreement Signed ({existing.agreementVersion}) on {formatDate(existing.signedAt)}
                </p>
                <p className="text-[11px] mt-0.5">
                  Executed by {existing.signedByName} ({existing.signedByTitle}) ·{" "}
                  {existing.signedByEmail}
                  {existing.ipAddress ? ` · Audit IP: ${existing.ipAddress}` : ""}
                </p>
              </div>
            </div>
          )}

          {/* Contract Clauses */}
          <div className="rounded-lg bg-canvas border border-hairline p-4 space-y-3.5 text-xs leading-relaxed">
            {terms.clauses.map((c) => (
              <div key={c.heading} className="space-y-1">
                <p className="font-semibold text-ink">{c.heading}</p>
                <p className="text-ink-secondary">{c.body}</p>
              </div>
            ))}
          </div>

          {error && (
            <div className="rounded-lg bg-[#fdecea] border border-[#a63026]/20 p-3 text-xs text-[#a63026] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* E-Signature Form */}
          <form onSubmit={handleSign} className="space-y-4">
            <div className="space-y-2.5 text-xs">
              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-canvas border border-hairline cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5"
                />
                <span className="text-ink">
                  I acknowledge that a platform fee (
                  <strong className="font-mono">
                    {formatCurrency(terms.introFeeCad, "CAD")}
                  </strong>{" "}
                  intro /{" "}
                  <strong className="font-mono">
                    {formatCurrency(terms.awardFeeCad, "CAD")}
                  </strong>{" "}
                  upon client pickup) is <strong>earned whenever a lead is found through Archeon</strong>.
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#fff8eb] border border-[#e4d3b3] cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedOffPlatform}
                  onChange={(e) => setAcceptedOffPlatform(e.target.checked)}
                  className="mt-0.5"
                />
                <span className="text-ink">
                  <strong>Off-Platform Payment &amp; Legal Entitlement Clause:</strong> I agree that
                  if payment or engagement with a client introduced by Archeon occurs separately
                  outside of the platform within {terms.nonCircumventionMonths} months,{" "}
                  <strong>
                    Archeon is fully entitled to and legally authorized to invoice and collect the
                    earned fee
                  </strong>
                  .
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Authorized Signatory Full Name *
                </label>
                <input
                  required
                  value={signedByName}
                  onChange={(e) => setSignedByName(e.target.value)}
                  placeholder="Full legal name"
                  className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Title / Authority *
                </label>
                <input
                  required
                  value={signedByTitle}
                  onChange={(e) => setSignedByTitle(e.target.value)}
                  placeholder="Partner / Managing Director"
                  className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Work Email *
                </label>
                <input
                  type="email"
                  required
                  value={signedByEmail}
                  onChange={(e) => setSignedByEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-ink"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-hairline">
              <span className="text-[11px] text-ink-muted inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-pine" />
                Signed electronically with timestamp &amp; IP audit trail
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-md text-xs font-medium bg-surface border border-hairline text-ink-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !acceptedTerms || !acceptedOffPlatform}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
                >
                  <FileSignature className="w-3.5 h-3.5" />
                  {submitting
                    ? "Signing..."
                    : existing
                      ? "Re-Sign & Update Agreement"
                      : "Sign & Unlock Bidding"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
