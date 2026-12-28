"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  CreditCard,
  Database,
  Handshake,
  Plus,
  Receipt,
  Sparkles,
} from "lucide-react";
import {
  SERVICE_CATEGORIES,
  formatCurrency,
  formatDate,
  type ServiceCategory,
} from "@/lib/constants";
import {
  OWNER_SUBSCRIPTION_PLANS,
  SUBSCRIPTION_PLAN_MAP,
  type BillingCycle,
  type IntroFeeTrigger,
  type SubscriptionTierKey,
} from "@/lib/monetization";

interface BillingData {
  testMode: boolean;
  owner: {
    id: string;
    name: string;
    email: string;
    organizationName: string;
    subscriptionTier: SubscriptionTierKey;
    subscriptionStatus: string;
    billingCycle: BillingCycle;
    subscriptionRenewsAt: string | null;
    storageQuotaGb: number;
  } | null;
  usage: {
    activeProjects: number;
    uploadedDocuments: number;
    estimatedStorageGb: number;
  };
  invoices: {
    id: string;
    invoiceNumber: string;
    planTier: string;
    billingCycle: string;
    amountCad: number;
    taxCad: number;
    totalCad: number;
    status: string;
    periodLabel: string;
    createdAt: string;
  }[];
  introductionFees: {
    id: string;
    invoiceNumber: string;
    triggerType: string;
    serviceCategory: string;
    payerRole: string;
    feeAmountCad: number;
    feeBasis: string;
    status: string;
    paidAt: string | null;
    notes: string | null;
    createdAt: string;
    project: { id: string; code: string; name: string };
    provider: { id: string; name: string; category: string; contactName: string };
  }[];
  signedAgreements?: {
    id: string;
    agreementVersion: string;
    signedByName: string;
    signedByTitle: string;
    signedByEmail: string;
    firmName: string;
    agreedIntroFeeCad: number;
    agreedAwardFeeCad: number;
    nonCircumventionMonths: number;
    ipAddress: string | null;
    signedAt: string;
    provider: { id: string; name: string; category: string };
  }[];
  projects: { id: string; code: string; name: string }[];
  providers: { id: string; name: string; category: string; contactName: string }[];
}

export function BillingHubClient() {
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"subscriptions" | "introductions">("subscriptions");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("MONTHLY");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Manual test intro fee simulator form
  const [showSimForm, setShowSimForm] = useState(false);
  const [simProjectId, setSimProjectId] = useState("");
  const [simProviderId, setSimProviderId] = useState("");
  const [simTrigger, setSimTrigger] = useState<IntroFeeTrigger>("INVITATION_CONNECTION");
  const [simPayer, setSimPayer] = useState("SERVICE_PROVIDER");

  const loadBilling = useCallback(async () => {
    const res = await fetch("/api/billing", { cache: "no-store" });
    if (res.ok) {
      const json: BillingData = await res.json();
      setData(json);
      if (json.owner?.billingCycle) setBillingCycle(json.owner.billingCycle);
      if (!simProjectId && json.projects[0]) setSimProjectId(json.projects[0].id);
      if (!simProviderId && json.providers[0]) setSimProviderId(json.providers[0].id);
    }
    setLoading(false);
  }, [simProjectId, simProviderId]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  async function postBilling(payload: Record<string, unknown>, msg: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setFeedback(msg);
        await loadBilling();
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-sm text-ink-muted">
        Loading Billing &amp; Monetization Hub...
      </div>
    );
  }

  const owner = data.owner;
  const currentTier = (owner?.subscriptionTier || "PRO") as SubscriptionTierKey;
  const currentPlan = SUBSCRIPTION_PLAN_MAP[currentTier] ?? OWNER_SUBSCRIPTION_PLANS[1];

  const totalIntroCad = data.introductionFees.reduce((s, f) => s + f.feeAmountCad, 0);
  const paidIntroCad = data.introductionFees
    .filter((f) => f.status === "PAID")
    .reduce((s, f) => s + f.feeAmountCad, 0);
  const openIntroCad = data.introductionFees
    .filter((f) => f.status === "INVOICED" || f.status === "PENDING")
    .reduce((s, f) => s + f.feeAmountCad, 0);
  const subMrrCad =
    currentPlan.monthlyCad > 0
      ? billingCycle === "ANNUAL"
        ? currentPlan.annualMonthlyCad
        : currentPlan.monthlyCad
      : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-pine font-semibold">
              Archeon Revenue &amp; Billing
            </span>
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-brass-soft text-brass font-semibold">
              Test Billing Mode · No Real Charges
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
            Owner Subscriptions &amp; Service Provider Introduction Fees
          </h1>
          <p className="text-xs sm:text-sm text-ink-secondary">
            Dual monetization testbed: monthly/annual SaaS subscriptions for Project Owners plus
            automated introduction fees when Archeon connects Owners with Canadian CRE service
            providers.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("subscriptions")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === "subscriptions"
                ? "bg-pine text-white shadow-xs"
                : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Owner Subscriptions
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("introductions")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === "introductions"
                ? "bg-pine text-white shadow-xs"
                : "bg-surface text-ink-secondary border border-hairline hover:text-ink"
            }`}
          >
            <Handshake className="w-3.5 h-3.5" />
            Introduction Fees ({data.introductionFees.length})
          </button>
        </div>
      </section>

      {/* Revenue KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="arch-card rounded-xl p-4">
          <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
            Current Owner Plan
          </p>
          <p className="mt-1 text-xl font-semibold text-ink">{currentPlan.name}</p>
          <p className="text-xs font-mono text-pine mt-0.5">
            {formatCurrency(subMrrCad, "CAD")}/mo ({billingCycle.toLowerCase()})
          </p>
        </div>

        <div className="arch-card rounded-xl p-4">
          <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
            Projects &amp; Central Storage
          </p>
          <p className="mt-1 text-xl font-mono font-semibold text-ink">
            {data.usage.activeProjects}
            <span className="text-xs text-ink-muted font-normal">
              /{currentPlan.maxActiveProjects ?? "∞"} projects
            </span>
          </p>
          <p className="text-xs font-mono text-ink-secondary mt-0.5 flex items-center gap-1">
            <Database className="w-3 h-3 text-pine" />
            {data.usage.estimatedStorageGb} GB / {currentPlan.storageQuotaGb} GB quota
          </p>
        </div>

        <div className="arch-card rounded-xl p-4">
          <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
            Introduction Fees Paid
          </p>
          <p className="mt-1 text-xl font-mono font-bold text-pine">
            {formatCurrency(paidIntroCad, "CAD")}
          </p>
          <p className="text-xs text-ink-secondary mt-0.5">
            Across {data.introductionFees.filter((f) => f.status === "PAID").length} settled
            connections
          </p>
        </div>

        <div className="arch-card rounded-xl p-4">
          <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
            Intro Fees Invoiced / Open
          </p>
          <p className="mt-1 text-xl font-mono font-bold text-brass">
            {formatCurrency(openIntroCad, "CAD")}
          </p>
          <p className="text-xs text-ink-secondary mt-0.5">
            Total pipeline: {formatCurrency(totalIntroCad, "CAD")}
          </p>
        </div>
      </section>

      {feedback && (
        <div className="rounded-lg bg-pine-soft border border-pine/20 px-4 py-2.5 text-xs text-pine flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: OWNER MONTHLY SUBSCRIPTIONS */}
      {activeTab === "subscriptions" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Owner Portfolio Subscription Plans (CAD)
              </h2>
              <p className="text-xs text-ink-secondary">
                Account: <strong className="text-ink">{owner?.organizationName}</strong> (
                {owner?.email}) · Central Canadian Data Room storage included.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-hairline bg-surface p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setBillingCycle("MONTHLY")}
                className={`px-3 py-1.5 rounded-md font-medium ${
                  billingCycle === "MONTHLY" ? "bg-pine text-white" : "text-ink-secondary"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("ANNUAL")}
                className={`px-3 py-1.5 rounded-md font-medium ${
                  billingCycle === "ANNUAL" ? "bg-pine text-white" : "text-ink-secondary"
                }`}
              >
                Annual (Save ~13%)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {OWNER_SUBSCRIPTION_PLANS.map((plan) => {
              const isCurrent =
                currentTier === plan.tier && owner?.billingCycle === billingCycle;
              const price =
                billingCycle === "ANNUAL" ? plan.annualMonthlyCad : plan.monthlyCad;

              return (
                <div
                  key={plan.tier}
                  className={`arch-card rounded-xl p-5 flex flex-col justify-between gap-5 ${
                    plan.highlighted ? "border-pine ring-1 ring-pine/20" : ""
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-pine font-semibold">
                        {plan.name}
                      </span>
                      {plan.highlighted && (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded bg-pine-soft text-pine font-semibold">
                          <Sparkles className="w-3 h-3" />
                          Most Popular
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-3xl font-mono font-bold text-ink">
                        {price === 0 ? "CA$0" : formatCurrency(price, "CAD")}
                        <span className="text-xs font-sans font-normal text-ink-muted">
                          {" "}
                          / month
                        </span>
                      </p>
                      <p className="text-xs text-ink-secondary mt-1">{plan.tagline}</p>
                    </div>

                    <ul className="space-y-2 pt-2 border-t border-hairline text-xs text-ink-secondary">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-pine mt-0.5 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={busy || isCurrent}
                    onClick={() =>
                      postBilling(
                        { action: "change_plan", planTier: plan.tier, billingCycle },
                        `Switched test subscription to ${plan.name} (${billingCycle.toLowerCase()}) and generated a test CAD invoice.`
                      )
                    }
                    className={`w-full py-2 rounded-md text-xs font-semibold transition-colors ${
                      isCurrent
                        ? "bg-subtle text-ink-muted cursor-default"
                        : "bg-pine text-white hover:bg-pine-hover"
                    }`}
                  >
                    {isCurrent
                      ? "Current Active Plan"
                      : `Switch to ${plan.name} (Test Checkout)`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Subscription Invoices */}
          <section className="arch-card rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
              <Receipt className="w-4 h-4 text-pine" />
              Test Subscription Invoices ({data.invoices.length})
            </h3>
            {data.invoices.length === 0 ? (
              <p className="text-xs text-ink-muted">
                No subscription invoices yet. Click any plan above to simulate a test billing cycle.
              </p>
            ) : (
              <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface overflow-hidden text-xs">
                {data.invoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-ink">
                        {inv.invoiceNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-subtle text-ink-secondary font-medium">
                        {inv.planTier} · {inv.periodLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      <span className="text-ink-muted">
                        Subtotal {formatCurrency(inv.amountCad, "CAD")} + HST{" "}
                        {formatCurrency(inv.taxCad, "CAD")}
                      </span>
                      <span className="font-bold text-ink">
                        {formatCurrency(inv.totalCad, "CAD")}
                      </span>
                      <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-pine-soft text-pine font-semibold">
                        {inv.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: SERVICE PROVIDER INTRODUCTION FEES */}
      {activeTab === "introductions" && (
        <div className="space-y-5">
          {/* Fee Schedule Banner */}
          <section className="arch-card rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Automated Introduction Fee Schedule (Test Mode · CAD)
                </h2>
                <p className="text-xs text-ink-secondary">
                  Fees are automatically logged whenever an Owner dispatches an RFP invitation or
                  awards a bid to a matched Canadian CRE Service Provider.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSimForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
              >
                <Plus className="w-3.5 h-3.5" />
                {showSimForm ? "Close" : "Simulate Test Connection Fee"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg bg-canvas border border-hairline p-3">
                <p className="font-mono text-[10px] uppercase text-ink-muted">
                  Specialist Intro (RFP Invite)
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-ink">CA$145</p>
                <p className="text-[11px] text-ink-secondary">
                  Lawyer, Appraiser, Architect, Planner, ESA, PQS, PM/DM
                </p>
              </div>
              <div className="rounded-lg bg-canvas border border-hairline p-3">
                <p className="font-mono text-[10px] uppercase text-ink-muted">
                  Capital / GC Intro (RFP Invite)
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-ink">CA$295</p>
                <p className="text-[11px] text-ink-secondary">
                  Lender, Equity Raiser, Mortgage Broker, General Contractor
                </p>
              </div>
              <div className="rounded-lg bg-canvas border border-hairline p-3">
                <p className="font-mono text-[10px] uppercase text-ink-muted">
                  Specialist Engagement Award
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-pine">CA$395</p>
                <p className="text-[11px] text-ink-secondary">
                  Triggered automatically on Bid Award
                </p>
              </div>
              <div className="rounded-lg bg-canvas border border-hairline p-3">
                <p className="font-mono text-[10px] uppercase text-ink-muted">
                  Capital / GC Engagement Award
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-pine">CA$950</p>
                <p className="text-[11px] text-ink-secondary">
                  Triggered automatically on Lender / GC Award
                </p>
              </div>
            </div>

            {showSimForm && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await postBilling(
                    {
                      action: "create_intro_fee",
                      projectId: simProjectId,
                      providerId: simProviderId,
                      triggerType: simTrigger,
                      payerRole: simPayer,
                    },
                    "Simulated introduction fee invoice created."
                  );
                  setShowSimForm(false);
                }}
                className="rounded-lg bg-canvas border border-pine/30 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
              >
                <div>
                  <label className="block text-[11px] text-ink-secondary mb-1">Project</label>
                  <select
                    value={simProjectId}
                    onChange={(e) => setSimProjectId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                  >
                    {data.projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-ink-secondary mb-1">
                    Service Provider
                  </label>
                  <select
                    value={simProviderId}
                    onChange={(e) => setSimProviderId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                  >
                    {data.providers.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.name} (
                        {SERVICE_CATEGORIES[pr.category as ServiceCategory]?.shortLabel ??
                          pr.category}
                        )
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-ink-secondary mb-1">Trigger Event</label>
                  <select
                    value={simTrigger}
                    onChange={(e) => setSimTrigger(e.target.value as IntroFeeTrigger)}
                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                  >
                    <option value="INVITATION_CONNECTION">RFP Invitation / Introduction</option>
                    <option value="BID_AWARD">Bid Award / Engagement</option>
                    <option value="INFO_UNLOCK">Deal Room Info Unlock</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-ink-secondary mb-1">Billed To</label>
                  <select
                    value={simPayer}
                    onChange={(e) => setSimPayer(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                  >
                    <option value="SERVICE_PROVIDER">Service Provider</option>
                    <option value="PROJECT_OWNER">Project Owner</option>
                    <option value="SPLIT">50/50 Split</option>
                  </select>
                </div>
                <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-1.5 rounded bg-pine text-white font-semibold"
                  >
                    Generate Test Intro Fee
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Introduction Fee Ledger */}
          <section className="arch-card rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-ink">
              Connection &amp; Introduction Fee Ledger ({data.introductionFees.length})
            </h3>
            {data.introductionFees.length === 0 ? (
              <p className="text-xs text-ink-muted py-4 text-center border border-dashed border-hairline rounded-lg">
                No introduction fees logged yet. Invite or award a provider in any project, or click
                &ldquo;Simulate Test Connection Fee&rdquo; above.
              </p>
            ) : (
              <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface overflow-hidden">
                {data.introductionFees.map((fee) => (
                  <div
                    key={fee.id}
                    className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-subtle text-ink">
                          {fee.invoiceNumber}
                        </span>
                        <span className="font-semibold text-ink">{fee.provider.name}</span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-pine-soft text-pine">
                          {SERVICE_CATEGORIES[fee.serviceCategory as ServiceCategory]?.shortLabel ??
                            fee.serviceCategory}
                        </span>
                        <Link
                          href={`/projects/${fee.project.id}`}
                          className="text-pine hover:underline font-medium"
                        >
                          {fee.project.code} · {fee.project.name}
                        </Link>
                      </div>
                      <p className="text-[11px] text-ink-secondary">
                        {fee.feeBasis} · Billed to{" "}
                        <strong>{fee.payerRole.replace(/_/g, " ")}</strong> ·{" "}
                        {formatDate(fee.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className="font-mono text-sm font-bold text-ink">
                        {formatCurrency(fee.feeAmountCad, "CAD")}
                      </span>
                      <span
                        className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded font-semibold ${
                          fee.status === "PAID"
                            ? "bg-pine-soft text-pine"
                            : fee.status === "WAIVED"
                              ? "bg-subtle text-ink-muted"
                              : "bg-brass-soft text-brass"
                        }`}
                      >
                        {fee.status}
                      </span>
                      {fee.status !== "PAID" && fee.status !== "WAIVED" && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              postBilling(
                                { action: "update_intro_fee", feeId: fee.id, status: "PAID" },
                                `Marked ${fee.invoiceNumber} as Paid (Test).`
                              )
                            }
                            className="px-2.5 py-1 rounded bg-pine text-white text-[11px] font-semibold hover:bg-pine-hover"
                          >
                            Simulate Pay
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              postBilling(
                                { action: "update_intro_fee", feeId: fee.id, status: "WAIVED" },
                                `Waived ${fee.invoiceNumber}.`
                              )
                            }
                            className="px-2 py-1 rounded bg-surface border border-hairline text-ink-secondary text-[11px]"
                          >
                            Waive
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Signed Provider Fee & Non-Circumvention Agreements Ledger */}
          <section className="arch-card rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-ink">
                  Signed Provider Fee &amp; Non-Circumvention Agreements (
                  {data.signedAgreements?.length ?? 0})
                </h3>
                <p className="text-xs text-ink-secondary">
                  Audit trail of providers who e-signed Archeon&apos;s lead-discovery &amp;
                  off-platform payment entitlement contract prior to bidding.
                </p>
              </div>
              <Link
                href="/provider"
                className="text-xs font-semibold text-pine hover:underline"
              >
                Test E-Sign Flow in Provider Portal →
              </Link>
            </div>
            {(data.signedAgreements?.length ?? 0) === 0 ? (
              <p className="text-xs text-ink-muted py-3 text-center border border-dashed border-hairline rounded-lg">
                No provider fee agreements signed yet.
              </p>
            ) : (
              <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface overflow-hidden text-xs">
                {(data.signedAgreements ?? []).map((ag) => (
                  <div
                    key={ag.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-pine-soft text-pine font-semibold">
                          {ag.agreementVersion}
                        </span>
                        <span className="font-semibold text-ink">{ag.firmName}</span>
                        <span className="text-ink-muted">
                          ({SERVICE_CATEGORIES[ag.provider.category as ServiceCategory]?.shortLabel ??
                            ag.provider.category})
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-secondary">
                        Signed by <strong>{ag.signedByName}</strong> ({ag.signedByTitle}) ·{" "}
                        {ag.signedByEmail} · {ag.nonCircumventionMonths}-mo off-platform clause
                        {ag.ipAddress ? ` · IP ${ag.ipAddress}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 font-mono shrink-0">
                      <span className="text-[11px] text-ink-secondary">
                        Intro {formatCurrency(ag.agreedIntroFeeCad, "CAD")} / Award{" "}
                        {formatCurrency(ag.agreedAwardFeeCad, "CAD")}
                      </span>
                      <span className="text-[10px] text-ink-muted">{formatDate(ag.signedAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
