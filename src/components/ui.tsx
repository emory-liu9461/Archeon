import React from "react";
import { SERVICE_CATEGORIES, type ServiceCategory } from "@/lib/constants";

const STATUS_STYLES: Record<string, { label: string; classes: string; dot: string }> = {
  INTAKE: { label: "Intake", classes: "bg-subtle text-ink-secondary border-hairline", dot: "bg-ink-muted" },
  SOURCING: { label: "Sourcing Team", classes: "bg-brass-soft text-brass border-[#e4d3b3]", dot: "bg-brass" },
  DILIGENCE: { label: "In Diligence", classes: "bg-pine-soft text-pine border-[#c3dad2]", dot: "bg-pine" },
  CLOSING: { label: "Closing", classes: "bg-[#e5f2ea] text-[#175c35] border-[#bfe0cc]", dot: "bg-[#175c35]" },
  CLOSED: { label: "Closed", classes: "bg-subtle text-ink border-hairline", dot: "bg-ink" },

  OPEN: { label: "Open", classes: "bg-subtle text-ink-secondary border-hairline", dot: "bg-ink-muted" },
  RFP_SENT: { label: "RFPs Active", classes: "bg-brass-soft text-brass border-[#e4d3b3]", dot: "bg-brass" },
  SHORTLISTED: { label: "Shortlisted", classes: "bg-[#eef2f7] text-[#284b7a] border-[#cdd9ea]", dot: "bg-[#284b7a]" },
  AWARDED: { label: "Awarded", classes: "bg-pine-soft text-pine border-[#c3dad2]", dot: "bg-pine" },

  SUBMITTED: { label: "Submitted", classes: "bg-subtle text-ink-secondary border-hairline", dot: "bg-ink-muted" },
  DECLINED: { label: "Not Selected", classes: "bg-subtle/70 text-ink-muted border-hairline", dot: "bg-ink-muted/60" },

  INVITED: { label: "Invited", classes: "bg-brass-soft text-brass border-[#e4d3b3]", dot: "bg-brass" },
  BID_SUBMITTED: { label: "Bid Received", classes: "bg-pine-soft text-pine border-[#c3dad2]", dot: "bg-pine" },

  AVAILABLE: { label: "Available", classes: "bg-pine-soft text-pine border-[#c3dad2]", dot: "bg-pine" },
  LIMITED: { label: "Limited Capacity", classes: "bg-brass-soft text-brass border-[#e4d3b3]", dot: "bg-brass" },
  AT_CAPACITY: { label: "At Capacity", classes: "bg-[#fbeae7] text-[#a63a2b] border-[#ecc4be]", dot: "bg-[#a63a2b]" },

  PENDING: { label: "Pending", classes: "bg-subtle text-ink-secondary border-hairline", dot: "bg-ink-muted" },
  IN_PROGRESS: { label: "In Progress", classes: "bg-brass-soft text-brass border-[#e4d3b3]", dot: "bg-brass" },
  IN_REVIEW: { label: "In Review", classes: "bg-[#eef2f7] text-[#284b7a] border-[#cdd9ea]", dot: "bg-[#284b7a]" },
  COMPLETED: { label: "Completed", classes: "bg-pine-soft text-pine border-[#c3dad2]", dot: "bg-pine" },
  BLOCKED: { label: "Blocked", classes: "bg-[#fbeae7] text-[#a63a2b] border-[#ecc4be]", dot: "bg-[#a63a2b]" },

  REQUIRED: { label: "Required", classes: "bg-ink text-white border-ink", dot: "bg-white" },
  RECOMMENDED: { label: "Recommended", classes: "bg-subtle text-ink-secondary border-hairline", dot: "bg-ink-secondary" },
  OPTIONAL: { label: "Optional", classes: "bg-surface text-ink-muted border-hairline", dot: "bg-ink-muted" },

  REQUESTED: { label: "Requested", classes: "bg-brass-soft text-brass border-[#e4d3b3]", dot: "bg-brass" },
  PROVIDED: { label: "Provided", classes: "bg-[#eef2f7] text-[#284b7a] border-[#cdd9ea]", dot: "bg-[#284b7a]" },
  VERIFIED: { label: "Verified & Ready", classes: "bg-pine-soft text-pine border-[#c3dad2]", dot: "bg-pine" },
};

export function StatusBadge({
  status,
  showDot = true,
  className = "",
}: {
  status: string;
  showDot?: boolean;
  className?: string;
}) {
  const style = STATUS_STYLES[status] ?? {
    label: status.replaceAll("_", " "),
    classes: "bg-subtle text-ink-secondary border-hairline",
    dot: "bg-ink-muted",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${style.classes} ${className}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />}
      {style.label}
    </span>
  );
}

export function MatchScorePill({ score }: { score: number }) {
  const tone =
    score >= 85
      ? "bg-pine text-white"
      : score >= 70
        ? "bg-brass text-white"
        : "bg-subtle text-ink-secondary border border-hairline";

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono font-medium tabular-nums ${tone}`}
    >
      <span>{score}</span>
      <span className="opacity-70 text-[10px]">/100</span>
    </span>
  );
}

export function CategoryTag({ category }: { category: string }) {
  const meta = SERVICE_CATEGORIES[category as ServiceCategory];
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-subtle text-ink-secondary border border-hairline">
      {meta?.shortLabel ?? category}
    </span>
  );
}
