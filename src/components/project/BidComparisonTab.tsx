"use client";

import { useEffect, useState } from "react";
import { Award, Bookmark, Check, Clock, ShieldCheck, Sparkles, X } from "lucide-react";
import { formatCurrency, parseJsonArray } from "@/lib/constants";
import { calculateAnnualDebtService } from "@/lib/matching";
import { CategoryTag, StatusBadge } from "@/components/ui";
import type { SerializedBid, SerializedProject, SerializedRequirement } from "./types";

interface BidComparisonTabProps {
  project: SerializedProject;
  initialRequirementId?: string | null;
  onRefresh: () => Promise<void>;
  onGoToClosing: () => void;
}

export function BidComparisonTab({
  project,
  initialRequirementId,
  onRefresh,
  onGoToClosing,
}: BidComparisonTabProps) {
  const requirementsWithBids = project.requirements.filter((r) => r.bids.length > 0);
  const [selectedReqId, setSelectedReqId] = useState<string>(
    initialRequirementId && requirementsWithBids.some((r) => r.id === initialRequirementId)
      ? initialRequirementId
      : requirementsWithBids[0]?.id ?? ""
  );
  const [actingBidId, setActingBidId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    if (
      initialRequirementId &&
      requirementsWithBids.some((r) => r.id === initialRequirementId)
    ) {
      setSelectedReqId(initialRequirementId);
    }
  }, [initialRequirementId, requirementsWithBids]);

  const activeReq: SerializedRequirement | undefined =
    requirementsWithBids.find((r) => r.id === selectedReqId) ?? requirementsWithBids[0];

  async function handleBidAction(bid: SerializedBid, action: "SHORTLIST" | "AWARD" | "DECLINE" | "REOPEN") {
    setActingBidId(bid.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/bids/${bid.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        if (action === "AWARD") {
          setBanner(
            `Awarded mandate to ${bid.provider.name}. They have been promoted to your Engaged Deal Team and discipline closing milestones are now live in the Closing Room.`
          );
        } else if (action === "SHORTLIST") {
          setBanner(`Shortlisted ${bid.provider.name} for final review.`);
        }
        await onRefresh();
      }
    } finally {
      setActingBidId(null);
    }
  }

  if (requirementsWithBids.length === 0) {
    return (
      <div className="arch-card rounded-xl p-10 text-center space-y-2">
        <p className="text-base font-semibold text-ink">No bids submitted yet</p>
        <p className="text-sm text-ink-secondary max-w-md mx-auto">
          Dispatch RFP invitations from the Match & RFP tab, then switch to the Provider Portal to submit structured lender term sheets or consultant quotes.
        </p>
      </div>
    );
  }

  const isLender = activeReq?.category === "LENDER";
  const bids = activeReq?.bids ?? [];

  // Highlighting helpers
  const lowestRate = isLender
    ? Math.min(...bids.map((b) => b.interestRate ?? Infinity))
    : Infinity;
  const highestLoan = isLender
    ? Math.max(...bids.map((b) => b.loanAmount ?? 0))
    : 0;
  const lowestFee = !isLender
    ? Math.min(...bids.map((b) => b.feeAmount ?? Infinity))
    : Infinity;
  const fastestTurnaround = Math.min(...bids.map((b) => b.turnaroundDays));

  return (
    <div className="space-y-6">
      {/* Service Line Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {requirementsWithBids.map((req) => {
          const active = req.id === activeReq?.id;
          return (
            <button
              key={req.id}
              type="button"
              onClick={() => {
                setSelectedReqId(req.id);
                setBanner(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                active
                  ? "bg-pine text-white border-pine shadow-xs"
                  : "bg-surface text-ink border-hairline hover:border-border-strong"
              }`}
            >
              <span>{req.title}</span>
              <span
                className={`font-mono px-1.5 py-0.5 rounded text-[10px] ${
                  active ? "bg-white/20 text-white" : "bg-subtle text-ink-secondary"
                }`}
              >
                {req.bids.length}
              </span>
            </button>
          );
        })}
      </div>

      {banner && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-pine-soft border border-[#c3dad2] text-sm text-pine">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{banner}</span>
          </div>
          <button
            type="button"
            onClick={onGoToClosing}
            className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded bg-pine text-white hover:bg-pine-hover"
          >
            View Deal Team & Closing Tracker
          </button>
        </div>
      )}

      {/* Requirement Context Header */}
      {activeReq && (
        <div className="arch-card rounded-xl overflow-hidden">
          <div className="p-5 border-b border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface">
            <div>
              <div className="flex items-center gap-2">
                <CategoryTag category={activeReq.category} />
                <StatusBadge status={activeReq.status} />
              </div>
              <h3 className="text-lg font-semibold text-ink mt-1.5">{activeReq.title}</h3>
              <p className="text-xs text-ink-secondary mt-0.5">{activeReq.scopeSummary}</p>
            </div>
            <div className="text-xs text-ink-muted shrink-0 font-mono">
              {bids.length} Normalized {isLender ? "Term Sheets" : "Proposals"}
            </div>
          </div>

          {/* Side-by-Side Comparison Matrix */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-hairline bg-canvas/80">
                  <th className="p-4 w-48 text-[11px] font-mono uppercase tracking-wider text-ink-muted align-top">
                    Comparison Term
                  </th>
                  {bids.map((bid) => (
                    <th
                      key={bid.id}
                      className={`p-4 align-top border-l border-hairline ${
                        bid.status === "AWARDED"
                          ? "bg-pine-soft/45"
                          : bid.status === "SHORTLISTED"
                            ? "bg-brass-soft/35"
                            : ""
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <StatusBadge status={bid.status} />
                          {bid.provider.verified && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-normal text-pine">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              {bid.provider.rating.toFixed(1)}★
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-ink">{bid.provider.name}</p>
                        <p className="text-xs font-normal text-ink-muted">
                          {bid.leadContact} · {bid.provider.hqCity}, {bid.provider.hqRegion}
                        </p>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-hairline text-sm">
                {isLender ? (
                  <>
                    {/* Lender Row 1: Indicative Rate & Spread */}
                    <tr>
                      <td className="p-4 text-xs font-medium text-ink-secondary bg-canvas/40">
                        Indicative Rate & Spread
                      </td>
                      {bids.map((bid) => {
                        const isBest = bid.interestRate === lowestRate;
                        return (
                          <td key={bid.id} className="p-4 border-l border-hairline align-top">
                            <div className="flex items-baseline gap-2">
                              <span className="text-lg font-mono font-semibold tabular-nums text-ink">
                                {bid.interestRate ? `${bid.interestRate.toFixed(2)}%` : "—"}
                              </span>
                              {isBest && (
                                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-pine text-white">
                                  Lowest Rate
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-ink-secondary mt-0.5">
                              {bid.rateType} · {bid.rateSpread || "Quoted spread"}
                            </p>
                          </td>
                        );
                      })}
                    </tr>

                    {/* Lender Row 2: Loan Proceeds & LTV */}
                    <tr>
                      <td className="p-4 text-xs font-medium text-ink-secondary bg-canvas/40">
                        Loan Proceeds & LTV
                      </td>
                      {bids.map((bid) => {
                        const isMax = bid.loanAmount === highestLoan && highestLoan > 0;
                        return (
                          <td key={bid.id} className="p-4 border-l border-hairline align-top">
                            <div className="flex items-baseline gap-2">
                              <span className="font-mono font-semibold tabular-nums text-ink">
                                {formatCurrency(bid.loanAmount, "CAD", true)}
                              </span>
                              {isMax && bids.length > 1 && (
                                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-brass-soft text-brass border border-[#e4d3b3]">
                                  Max Proceeds
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-mono text-ink-secondary mt-0.5">
                              {bid.ltvPercent ? `${bid.ltvPercent.toFixed(1)}% LTV / LTC` : "—"}
                            </p>
                          </td>
                        );
                      })}
                    </tr>

                    {/* Lender Row 3: Term & Amortization */}
                    <tr>
                      <td className="p-4 text-xs font-medium text-ink-secondary bg-canvas/40">
                        Term & Amortization
                      </td>
                      {bids.map((bid) => (
                        <td key={bid.id} className="p-4 border-l border-hairline font-mono text-xs text-ink">
                          {bid.termYears ? `${bid.termYears}-Yr Term` : "—"} ·{" "}
                          {bid.amortizationYears && bid.amortizationYears > 0
                            ? `${bid.amortizationYears}-Yr Amort`
                            : "Full Interest-Only"}
                        </td>
                      ))}
                    </tr>

                    {/* Lender Row 4: Est. Annual Debt Service (Canadian Semi-Annual) */}
                    <tr>
                      <td className="p-4 text-xs font-medium text-ink-secondary bg-canvas/40">
                        Est. Annual Debt Service
                        <span className="block text-[10px] text-ink-muted font-normal">
                          Canadian semi-annual basis
                        </span>
                      </td>
                      {bids.map((bid) => {
                        const ads = calculateAnnualDebtService(
                          bid.loanAmount,
                          bid.interestRate,
                          bid.amortizationYears
                        );
                        return (
                          <td key={bid.id} className="p-4 border-l border-hairline font-mono text-sm font-medium tabular-nums text-ink">
                            {ads ? `${formatCurrency(ads, "CAD")} / yr` : "—"}
                          </td>
                        );
                      })}
                    </tr>

                    {/* Lender Row 5: Origination Fee & Recourse */}
                    <tr>
                      <td className="p-4 text-xs font-medium text-ink-secondary bg-canvas/40">
                        Origination Fee & Recourse
                      </td>
                      {bids.map((bid) => (
                        <td key={bid.id} className="p-4 border-l border-hairline text-xs space-y-1">
                          <p className="font-mono text-ink">
                            {bid.originationFeePct !== null
                              ? `${bid.originationFeePct.toFixed(2)}% (${formatCurrency(
                                  ((bid.loanAmount ?? 0) * bid.originationFeePct) / 100,
                                  "CAD"
                                )})`
                              : "—"}
                          </p>
                          <p className="text-ink-secondary">
                            {bid.recourse ? bid.recourse.replaceAll("_", " ") : "—"}
                          </p>
                        </td>
                      ))}
                    </tr>

                    {/* Lender Row 6: Prepayment */}
                    <tr>
                      <td className="p-4 text-xs font-medium text-ink-secondary bg-canvas/40">
                        Prepayment Terms
                      </td>
                      {bids.map((bid) => (
                        <td key={bid.id} className="p-4 border-l border-hairline text-xs text-ink-secondary">
                          {bid.prepayment || "Standard institutional terms"}
                        </td>
                      ))}
                    </tr>
                  </>
                ) : (
                  <>
                    {/* Advisory Row 1: Quoted Fee */}
                    <tr>
                      <td className="p-4 text-xs font-medium text-ink-secondary bg-canvas/40">
                        Quoted Fee & Structure
                      </td>
                      {bids.map((bid) => {
                        const isLowest = bid.feeAmount === lowestFee && bids.length > 1;
                        return (
                          <td key={bid.id} className="p-4 border-l border-hairline align-top">
                            <div className="flex items-baseline gap-2">
                              <span className="text-lg font-mono font-semibold tabular-nums text-ink">
                                {formatCurrency(bid.feeAmount, "CAD")}
                              </span>
                              {isLowest && (
                                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-pine text-white">
                                  Lowest Fee
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-ink-secondary mt-0.5">
                              {bid.feeType ? bid.feeType.replaceAll("_", " ") : "Fixed Fee"}
                              {bid.retainerAmount
                                ? ` · ${formatCurrency(bid.retainerAmount, "CAD")} retainer`
                                : " · Zero upfront retainer"}
                            </p>
                          </td>
                        );
                      })}
                    </tr>

                    {/* Advisory Row 2: Deliverables */}
                    <tr>
                      <td className="p-4 text-xs font-medium text-ink-secondary bg-canvas/40">
                        Included Deliverables
                      </td>
                      {bids.map((bid) => {
                        const items = parseJsonArray(bid.deliverables);
                        return (
                          <td key={bid.id} className="p-4 border-l border-hairline align-top">
                            {items.length > 0 ? (
                              <ul className="space-y-1 text-xs text-ink-secondary">
                                {items.map((d) => (
                                  <li key={d} className="flex items-start gap-1.5">
                                    <Check className="w-3.5 h-3.5 text-pine shrink-0 mt-0.5" />
                                    <span>{d}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <span className="text-xs text-ink-muted">Standard scope package</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  </>
                )}

                {/* Shared Row: Turnaround */}
                <tr>
                  <td className="p-4 text-xs font-medium text-ink-secondary bg-canvas/40">
                    {isLender ? "Est. Days to Closing" : "Delivery Turnaround"}
                  </td>
                  {bids.map((bid) => {
                    const isFastest = bid.turnaroundDays === fastestTurnaround && bids.length > 1;
                    return (
                      <td key={bid.id} className="p-4 border-l border-hairline text-xs">
                        <span className="inline-flex items-center gap-1.5 font-mono font-medium text-ink">
                          <Clock className="w-3.5 h-3.5 text-ink-muted" />
                          {bid.turnaroundDays} days
                        </span>
                        {isFastest && (
                          <span className="ml-2 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-pine-soft text-pine">
                            Fastest
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* Shared Row: Proposal Summary */}
                <tr>
                  <td className="p-4 text-xs font-medium text-ink-secondary bg-canvas/40">
                    Execution Approach
                  </td>
                  {bids.map((bid) => (
                    <td key={bid.id} className="p-4 border-l border-hairline text-xs text-ink-secondary leading-relaxed align-top">
                      {bid.summary}
                    </td>
                  ))}
                </tr>

                {/* Shared Row: Conditions / Assumptions */}
                <tr>
                  <td className="p-4 text-xs font-medium text-ink-secondary bg-canvas/40">
                    Conditions & Assumptions
                  </td>
                  {bids.map((bid) => (
                    <td key={bid.id} className="p-4 border-l border-hairline text-xs text-ink-muted leading-relaxed align-top">
                      {bid.assumptions || "Standard market closing assumptions."}
                    </td>
                  ))}
                </tr>

                {/* Action Row */}
                <tr className="bg-canvas/50">
                  <td className="p-4 text-xs font-semibold text-ink">Mandate Decision</td>
                  {bids.map((bid) => (
                    <td key={bid.id} className="p-4 border-l border-hairline align-top">
                      {bid.status === "AWARDED" ? (
                        <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-pine text-white">
                          <Award className="w-3.5 h-3.5" />
                          Mandate Awarded
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={actingBidId === bid.id}
                            onClick={() => handleBidAction(bid, "AWARD")}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50 transition-colors"
                          >
                            <Award className="w-3.5 h-3.5" />
                            {actingBidId === bid.id ? "Updating..." : "Award Mandate"}
                          </button>
                          {bid.status !== "SHORTLISTED" && bid.status !== "DECLINED" && (
                            <button
                              type="button"
                              disabled={actingBidId === bid.id}
                              onClick={() => handleBidAction(bid, "SHORTLIST")}
                              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-border-strong"
                            >
                              <Bookmark className="w-3.5 h-3.5 text-brass" />
                              Shortlist
                            </button>
                          )}
                          {bid.status !== "DECLINED" && (
                            <button
                              type="button"
                              disabled={actingBidId === bid.id}
                              onClick={() => handleBidAction(bid, "DECLINE")}
                              className="inline-flex items-center gap-1 px-2 py-2 rounded-md text-xs text-ink-muted hover:text-[#a63a2b]"
                              title="Decline bid"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
