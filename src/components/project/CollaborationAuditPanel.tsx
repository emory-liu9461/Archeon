"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Bell,
  CheckCircle2,
  Clock,
  FileSignature,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { formatDate } from "@/lib/constants";
import {
  buildPortfolioActionQueues,
  buildProjectActivityFeed,
  getDocumentExpiryInfo,
  type ActivityRoleFilter,
} from "@/lib/workflow-intelligence";
import type { SerializedProject } from "./types";

interface CollaborationAuditPanelProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
}

const ROLE_FILTERS: { id: ActivityRoleFilter; label: string }[] = [
  { id: "ALL", label: "All Parties" },
  { id: "OWNER", label: "Owner" },
  { id: "DM", label: "Development Mgr" },
  { id: "PM", label: "Property Mgr" },
  { id: "PROVIDER", label: "Service Providers" },
  { id: "EXTERNAL", label: "External" },
];

export function CollaborationAuditPanel({
  project,
  onRefresh,
}: CollaborationAuditPanelProps) {
  const [subTab, setSubTab] = useState<"queues" | "approvals" | "feed">("queues");
  const [roleFilter, setRoleFilter] = useState<ActivityRoleFilter>("ALL");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Document approval form
  const uploadedDocs = (project.documents ?? []).filter((d) => d.status !== "REQUESTED");
  const [selectedDocId, setSelectedDocId] = useState(uploadedDocs[0]?.id ?? "");
  const [approverName, setApproverName] = useState(project.sponsorContact);
  const [approverRole, setApproverRole] = useState("PROJECT_OWNER");
  const [approvalNotes, setApprovalNotes] = useState("");

  const { waitingOnMe, waitingOnOthers } = useMemo(
    () => buildPortfolioActionQueues([project]),
    [project]
  );

  const feed = useMemo(() => buildProjectActivityFeed(project), [project]);
  const filteredFeed =
    roleFilter === "ALL" ? feed : feed.filter((e) => e.roleBucket === roleFilter);

  const approvals = project.documentApprovals ?? [];

  async function callApprovals(payload: Record<string, unknown>, msg: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/approvals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setFeedback(msg);
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="arch-card rounded-xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            Action Queues, Multi-Party Sign-Offs &amp; Role-Based Activity Digest
          </p>
          <h3 className="text-base font-semibold text-ink mt-0.5">
            Follow-Up Reminders, Document Approvals &amp; Chronological Audit Log
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            {
              id: "queues" as const,
              label: "Waiting On Me / Others",
              count: waitingOnMe.length + waitingOnOthers.length,
            },
            {
              id: "approvals" as const,
              label: "Document Sign-Offs",
              count: approvals.length,
            },
            { id: "feed" as const, label: "Activity Feed", count: feed.length },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium ${
                subTab === t.id
                  ? "bg-pine text-white"
                  : "bg-canvas text-ink-secondary border border-hairline hover:text-ink"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                  subTab === t.id ? "bg-white/20 text-white" : "bg-subtle text-ink-secondary"
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg bg-pine-soft px-3.5 py-2 text-xs text-pine flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* 1. WAITING ON ME vs WAITING ON OTHERS + AUTOMATED FOLLOW-UP REMINDERS */}
      {subTab === "queues" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-lg bg-canvas border border-hairline p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-mono uppercase tracking-wider font-semibold text-brass flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Waiting On Me ({waitingOnMe.length})
              </p>
            </div>
            {waitingOnMe.length === 0 ? (
              <p className="text-xs text-ink-muted py-3">
                Nothing blocking on the Owner right now.
              </p>
            ) : (
              <div className="space-y-2">
                {waitingOnMe.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-md bg-surface border border-hairline text-xs flex items-start justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-brass-soft text-brass font-semibold">
                        {item.category}
                      </span>
                      <p className="font-semibold text-ink">{item.title}</p>
                      <p className="text-[11px] text-ink-muted">{item.meta}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg bg-canvas border border-hairline p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-mono uppercase tracking-wider font-semibold text-pine flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5" />
                Waiting On Others ({waitingOnOthers.length})
              </p>
            </div>
            {waitingOnOthers.length === 0 ? (
              <p className="text-xs text-ink-muted py-3">
                No overdue or open external items waiting on other parties.
              </p>
            ) : (
              <div className="space-y-2">
                {waitingOnOthers.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-md bg-surface border border-hairline text-xs flex items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-subtle text-ink-secondary font-semibold">
                        {item.category}
                      </span>
                      <p className="font-semibold text-ink truncate">{item.title}</p>
                      <p className="text-[11px] text-ink-muted">{item.meta}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callApprovals(
                          {
                            action: "send_reminder",
                            targetParty: item.party || "Related Party",
                            subject: item.title,
                            senderName: project.sponsorContact,
                          },
                          `Sent follow-up reminder to ${item.party || "related party"} for "${item.title}".`
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-pine-soft text-pine hover:bg-pine hover:text-white text-[11px] font-semibold shrink-0 transition-colors"
                    >
                      <Send className="w-3 h-3" />
                      Remind
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. MULTI-PARTY DOCUMENT APPROVAL & SIGN-OFF AUDIT TRAIL */}
      {subTab === "approvals" && (
        <div className="space-y-4">
          <div className="rounded-lg bg-canvas border border-hairline p-4 space-y-3 text-xs">
            <p className="font-semibold text-ink flex items-center gap-1.5">
              <FileSignature className="w-4 h-4 text-pine" />
              Record Formal Approval / E-Sign-Off on a Vault Document
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Vault Document</label>
                <select
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                >
                  {uploadedDocs.map((d) => {
                    const exp = getDocumentExpiryInfo(d);
                    return (
                      <option key={d.id} value={d.id}>
                        {d.title} (v{d.versionNumber ?? 1})
                        {exp.status === "EXPIRED" ? " [EXPIRED]" : ""}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Signatory Name</label>
                <input
                  value={approverName}
                  onChange={(e) => setApproverName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-secondary mb-1">Signatory Role</label>
                <select
                  value={approverRole}
                  onChange={(e) => setApproverRole(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                >
                  <option value="PROJECT_OWNER">Project Owner</option>
                  <option value="DEVELOPMENT_MANAGER">Development Manager</option>
                  <option value="PROPERTY_MANAGER">Property Manager</option>
                  <option value="SERVICE_PROVIDER">Lender / Consultant</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <input
                  value={approvalNotes}
                  onChange={(e) => setApprovalNotes(e.target.value)}
                  placeholder="Sign-off note or requested revision details (optional)..."
                  className="w-full px-2.5 py-1.5 rounded bg-surface border border-hairline"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={busy || !selectedDocId}
                  onClick={() =>
                    callApprovals(
                      {
                        action: "approve_document",
                        documentId: selectedDocId,
                        approverName,
                        approverRole,
                        decision: "CHANGES_REQUESTED",
                        notes: approvalNotes,
                      },
                      "Recorded 'Changes Requested' in the document audit trail."
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-surface border border-hairline text-[#a63026] font-medium"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Request Changes
                </button>
                <button
                  type="button"
                  disabled={busy || !selectedDocId}
                  onClick={() =>
                    callApprovals(
                      {
                        action: "approve_document",
                        documentId: selectedDocId,
                        approverName,
                        approverRole,
                        decision: "APPROVED",
                        notes: approvalNotes,
                      },
                      "Document signed off & verified in the audit trail."
                    )
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-pine text-white font-semibold hover:bg-pine-hover"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Approve &amp; Sign Off
                </button>
              </div>
            </div>
          </div>

          {approvals.length === 0 ? (
            <p className="text-xs text-ink-muted py-3 text-center border border-dashed border-hairline rounded-lg">
              No formal document sign-offs recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface">
              {approvals.map((a) => {
                const doc = project.documents?.find((d) => d.id === a.documentId);
                return (
                  <div
                    key={a.id}
                    className="p-3 text-xs flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-mono text-[10px] uppercase px-1.5 py-0.5 rounded font-semibold ${
                            a.decision === "APPROVED"
                              ? "bg-pine-soft text-pine"
                              : "bg-[#fdecea] text-[#a63026]"
                          }`}
                        >
                          {a.decision.replace(/_/g, " ")}
                        </span>
                        <span className="font-semibold text-ink">
                          {doc?.title ?? "Vault Document"} (v{a.versionNumber})
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-secondary">
                        Signed by {a.approverName} ({a.approverRole.replace(/_/g, " ")})
                        {a.notes ? ` · "${a.notes}"` : ""}
                      </p>
                    </div>
                    <span className="font-mono text-[10px] text-ink-muted">
                      {formatDate(a.signedAt)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 3. ROLE-BASED ACTIVITY FEED & DIGEST */}
      {subTab === "feed" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {ROLE_FILTERS.map((rf) => (
              <button
                key={rf.id}
                type="button"
                onClick={() => setRoleFilter(rf.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                  roleFilter === rf.id
                    ? "bg-pine text-white"
                    : "bg-canvas text-ink-secondary border border-hairline hover:text-ink"
                }`}
              >
                {rf.label}
              </button>
            ))}
          </div>

          <div className="divide-y divide-hairline border border-hairline rounded-lg bg-surface max-h-[360px] overflow-y-auto">
            {filteredFeed.length === 0 ? (
              <p className="text-xs text-ink-muted p-4 text-center">
                No activity recorded for this role filter yet.
              </p>
            ) : (
              filteredFeed.slice(0, 30).map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Activity className="w-3 h-3 text-pine shrink-0" />
                      <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-subtle text-ink-secondary font-semibold">
                        {entry.badge}
                      </span>
                      <span className="font-semibold text-ink">{entry.actor}</span>
                    </div>
                    <p className="text-ink">{entry.title}</p>
                    {entry.detail && <p className="text-[11px] text-ink-muted">{entry.detail}</p>}
                  </div>
                  <span className="font-mono text-[10px] text-ink-muted shrink-0">
                    {formatDate(entry.timestamp)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
