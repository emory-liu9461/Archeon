"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  HardHat,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Send,
  Users,
} from "lucide-react";
import { formatCurrency } from "@/lib/constants";
import { DEVELOPMENT_PHASE_MAP, type DevelopmentPhaseKey } from "@/lib/development-workflow";
import { CategoryTag, StatusBadge } from "@/components/ui";
import { DevelopmentWorkflowTab } from "@/components/project/DevelopmentWorkflowTab";
import type {
  SerializedDevelopmentWorkItem,
  SerializedInterPartyRequest,
  SerializedProject,
  SerializedProjectDocument,
} from "@/components/project/types";

export interface DevelopmentProjectItem {
  id: string;
  code: string;
  name: string;
  sponsorName: string;
  sponsorContact: string;
  developmentManagementMode?: string;
  developmentManagerName: string | null;
  developmentManagerContact: string | null;
  developmentManagerEmail: string | null;
  allowDmUploads: boolean;
  developmentPhase: string;
  dealType: string;
  assetClass: string;
  propertyCategory: string;
  status: string;
  address: string;
  city: string;
  region: string;
  purchasePrice: number;
  hardCosts: number | null;
  softCosts: number | null;
  squareFeet: number;
  relatedParties: {
    providerId: string;
    firmName: string;
    category: string;
    categoryLabel: string;
    contactName: string;
    contactTitle: string;
    contactEmail: string;
    relationshipStatus: string;
  }[];
  developmentWorkItems: SerializedDevelopmentWorkItem[];
  documents: SerializedProjectDocument[];
  interPartyRequests: SerializedInterPartyRequest[];
}

interface DevelopmentManagerWorkflowSectionProps {
  isAuthorizedDmSession: boolean;
  dmFirmName: string;
  dmContactName: string;
  developmentProjects: DevelopmentProjectItem[];
  onRefresh: () => Promise<void>;
}

export function DevelopmentManagerWorkflowSection({
  isAuthorizedDmSession,
  dmFirmName,
  dmContactName,
  developmentProjects,
  onRefresh,
}: DevelopmentManagerWorkflowSectionProps) {
  const [selectedId, setSelectedId] = useState<string>(developmentProjects[0]?.id ?? "");
  const [contactTarget, setContactTarget] = useState<
    DevelopmentProjectItem["relatedParties"][number] | null
  >(null);
  const [contactSubject, setContactSubject] = useState("");
  const [contactDetails, setContactDetails] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const [coordFeedback, setCoordFeedback] = useState<string | null>(null);
  const [coordError, setCoordError] = useState<string | null>(null);

  if (!isAuthorizedDmSession) {
    return (
      <section className="arch-card rounded-xl p-8 text-center max-w-2xl mx-auto space-y-4">
        <div className="w-11 h-11 rounded-full bg-brass-soft text-brass flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold text-ink">
            Development Manager Service Provider Sign-In Required
          </h3>
          <p className="text-xs text-ink-secondary leading-relaxed">
            The Development Manager workflow (coordinating rezoning, site plan approvals, building
            permits, GC tenders, PQS construction draws, and occupancy handover outside of Property
            Management) is unlocked for accounts signed up as a{" "}
            <strong>Service Provider → Development Manager</strong>.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link
            href="/signup?role=provider&category=PROJECT_MANAGER"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
          >
            Sign Up as Development Manager
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-border-strong"
          >
            Log In (Demo DM: dm@keystonepm.ca)
          </Link>
        </div>
      </section>
    );
  }

  const selectedProject =
    developmentProjects.find((p) => p.id === selectedId) ?? developmentProjects[0];

  async function handleSendCoordinationRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProject || !contactTarget || !contactSubject.trim()) return;
    setSendingMsg(true);
    setCoordError(null);
    try {
      const res = await fetch(`/api/projects/${selectedProject.id}/interparty`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestType: "COORDINATION_NOTE",
          fromRole: "DEVELOPMENT_MANAGER",
          fromCategory: "PROJECT_MANAGER",
          fromName: `${dmContactName} (${dmFirmName})`,
          toRole: "SERVICE_PROVIDER",
          toCategory: contactTarget.category,
          toName: contactTarget.firmName,
          toProviderId: contactTarget.providerId,
          subject: contactSubject.trim(),
          details:
            contactDetails.trim() ||
            `Development coordination request from ${dmFirmName} for ${selectedProject.name}.`,
        }),
      });
      if (!res.ok) throw new Error("Failed to send coordination request");
      setCoordFeedback(`Sent coordination request to ${contactTarget.firmName}.`);
      setContactTarget(null);
      setContactSubject("");
      setContactDetails("");
      await onRefresh();
    } catch (err) {
      setCoordError(err instanceof Error ? err.message : "Failed to send request");
    } finally {
      setSendingMsg(false);
    }
  }

  if (!selectedProject) {
    return (
      <section className="arch-card rounded-xl p-8 text-center space-y-2">
        <HardHat className="w-8 h-8 text-brass mx-auto" />
        <h3 className="text-base font-semibold text-ink">No Active Development Projects</h3>
        <p className="text-xs text-ink-secondary">
          Ground-up development and value-add conversion projects will appear here for Development
          Manager coordination.
        </p>
      </section>
    );
  }

  // Adapt DevelopmentProjectItem to SerializedProject shape for DevelopmentWorkflowTab
  const projectForTab = selectedProject as unknown as SerializedProject;

  return (
    <div className="space-y-6">
      {/* Project Switcher Header */}
      <section className="arch-card rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-brass font-semibold flex items-center gap-1.5">
              <HardHat className="w-3.5 h-3.5" />
              Development Manager Command Centre · {dmFirmName}
            </p>
            <h2 className="text-base font-semibold text-ink mt-0.5">
              Active Building Development Projects ({developmentProjects.length})
            </h2>
          </div>
          <Link
            href={`/projects/${selectedProject.id}?tab=development`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine hover:underline"
          >
            Open Full Project Workspace
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {developmentProjects.map((proj) => {
            const active = proj.id === selectedProject.id;
            const phaseMeta =
              DEVELOPMENT_PHASE_MAP[
                (proj.developmentPhase || "PRE_DEVELOPMENT") as DevelopmentPhaseKey
              ];
            const approvedCount = proj.developmentWorkItems.filter(
              (i) => i.status === "APPROVED"
            ).length;

            return (
              <button
                key={proj.id}
                type="button"
                onClick={() => setSelectedId(proj.id)}
                className={`p-3.5 rounded-lg border text-left transition-all space-y-1.5 ${
                  active
                    ? "bg-pine text-white border-pine shadow-xs"
                    : "bg-canvas border-hairline text-ink hover:border-pine/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-[10px] uppercase ${
                      active ? "text-white/80" : "text-ink-muted"
                    }`}
                  >
                    {proj.code}
                  </span>
                  <div className="flex items-center gap-1">
                    {proj.developmentManagementMode === "CO_DEVELOPMENT" && (
                      <span
                        className={`font-mono text-[9px] uppercase px-1.5 py-0.5 rounded ${
                          active ? "bg-white/20 text-white" : "bg-pine-soft text-pine"
                        }`}
                      >
                        Co-DM
                      </span>
                    )}
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                        active ? "bg-white/20 text-white" : "bg-brass-soft text-brass"
                      }`}
                    >
                      {phaseMeta?.shortLabel ?? "Pre-Dev"}
                    </span>
                  </div>
                </div>
                <p className="text-sm font-semibold truncate">{proj.name}</p>
                <p
                  className={`text-[11px] flex items-center gap-1 truncate ${
                    active ? "text-white/80" : "text-ink-secondary"
                  }`}
                >
                  <MapPin className="w-3 h-3 shrink-0" />
                  {proj.city}, {proj.region} · {formatCurrency(proj.purchasePrice, "CAD", true)}
                </p>
                <p
                  className={`font-mono text-[10px] ${
                    active ? "text-white/80" : "text-ink-muted"
                  }`}
                >
                  {approvedCount}/{proj.developmentWorkItems.length} deliverables approved ·{" "}
                  {proj.relatedParties.length} consultants
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 6-Phase Development Workflow for Selected Project */}
      <DevelopmentWorkflowTab
        key={selectedProject.id}
        project={projectForTab}
        onRefresh={onRefresh}
        actorRole="DEVELOPMENT_MANAGER"
        actorName={`${dmContactName} (${dmFirmName})`}
      />

      {/* Development Team Roster & Inter-Party Coordination */}
      <section className="arch-card rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-pine font-semibold flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Development Team &amp; Consultant Coordination
            </p>
            <h3 className="text-base font-semibold text-ink mt-0.5">
              Architects, Planners, Engineers, PQS, GC &amp; Lender ({selectedProject.relatedParties.length})
            </h3>
          </div>
          <span className="text-xs text-ink-muted">
            Owner: <strong className="text-ink">{selectedProject.sponsorName}</strong>
          </span>
        </div>

        {coordFeedback && (
          <div className="rounded-lg bg-pine-soft px-3.5 py-2 text-xs text-pine flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {coordFeedback}
          </div>
        )}
        {coordError && (
          <div className="rounded-lg bg-[#fdecea] px-3.5 py-2 text-xs text-[#a63026]">
            {coordError}
          </div>
        )}

        {selectedProject.relatedParties.length === 0 ? (
          <p className="text-xs text-ink-secondary">
            No consultants matched or invited to this development project yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {selectedProject.relatedParties.map((party) => (
              <div
                key={`${party.providerId}-${party.category}`}
                className="rounded-lg bg-canvas border border-hairline p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <CategoryTag category={party.category} />
                    <StatusBadge status={party.relationshipStatus} />
                  </div>
                  <p className="text-sm font-semibold text-ink flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                    <span className="truncate">{party.firmName}</span>
                  </p>
                  <p className="text-xs text-ink-secondary">
                    {party.contactName} · {party.contactTitle}
                  </p>
                  <p className="text-[11px] font-mono text-ink-muted flex items-center gap-1 truncate">
                    <Mail className="w-3 h-3 shrink-0" />
                    {party.contactEmail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setContactTarget(party);
                    setContactSubject(`Development Coordination — ${selectedProject.code}`);
                    setContactDetails("");
                  }}
                  className="inline-flex items-center justify-center gap-1.5 w-full px-3 py-1.5 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-pine hover:text-pine transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Coordinate / Request Deliverable
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Inline Coordination Request Form */}
        {contactTarget && (
          <form
            onSubmit={handleSendCoordinationRequest}
            className="rounded-lg bg-canvas border border-pine/30 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-ink">
                Send Development Coordination Request to {contactTarget.firmName} (
                {contactTarget.categoryLabel})
              </p>
              <button
                type="button"
                onClick={() => setContactTarget(null)}
                className="text-xs text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>
            <input
              type="text"
              required
              value={contactSubject}
              onChange={(e) => setContactSubject(e.target.value)}
              placeholder="Subject (e.g. Updated IFP Structural Drawings for Building Permit)"
              className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
            />
            <textarea
              rows={2}
              value={contactDetails}
              onChange={(e) => setContactDetails(e.target.value)}
              placeholder="Details, required submission date, municipal comment reference..."
              className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sendingMsg}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {sendingMsg ? "Sending..." : "Send Request"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
