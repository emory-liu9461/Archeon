import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckSquare,
  CreditCard,
  EyeOff,
  FileText,
  HardHat,
  KeyRound,
  ListChecks,
  MapPin,
  Network,
  Plus,
  Receipt,
  Shield,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  DEAL_TYPES,
  ASSET_CLASSES,
  daysUntil,
  formatCurrency,
  formatDate,
} from "@/lib/constants";
import { StatusBadge } from "@/components/ui";
import { buildPortfolioActionQueues } from "@/lib/workflow-intelligence";
import { classifyProject } from "@/lib/project-lifecycle";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [projects, providerCount] = await Promise.all([
    prisma.project.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        requirements: {
          include: {
            bids: { select: { id: true, status: true, providerId: true } },
            invitations: { select: { id: true, status: true, providerId: true } },
          },
        },
        milestones: {
          orderBy: { dueDate: "asc" },
          select: { id: true, title: true, status: true, dueDate: true },
        },
        documents: {
          select: {
            id: true,
            title: true,
            docType: true,
            status: true,
            expiresAt: true,
            updatedAt: true,
            createdAt: true,
          },
        },
        portfolioRecords: {
          select: {
            id: true,
            recordType: true,
            status: true,
            title: true,
            counterparty: true,
            endDate: true,
            amountAnnual: true,
          },
        },
        interPartyRequests: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            requestType: true,
            status: true,
            subject: true,
            fromName: true,
            toName: true,
            toRole: true,
          },
        },
        externalSharePackages: {
          select: { id: true, packageTitle: true, recipientFirm: true, status: true },
        },
        closingConditions: {
          select: {
            id: true,
            code: true,
            title: true,
            status: true,
            blocking: true,
            responsibleRole: true,
          },
        },
        changeOrders: {
          select: {
            id: true,
            coNumber: true,
            title: true,
            amount: true,
            status: true,
            requiresOwnerSignOff: true,
          },
        },
        rfiSubmittals: {
          select: {
            id: true,
            rfiNumber: true,
            title: true,
            assignedPartyName: true,
            dueDate: true,
            status: true,
          },
        },
      },
    }),
    prisma.provider.count(),
  ]);

  const { waitingOnMe, waitingOnOthers } = buildPortfolioActionQueues(
    JSON.parse(JSON.stringify(projects))
  );

  const totalVolume = projects.reduce((sum, p) => sum + p.purchasePrice, 0);
  const totalNoi = projects.reduce((sum, p) => sum + (p.inPlaceNoi ?? 0), 0);

  // Live Tasks across all properties
  const openPeerRequests = projects.reduce(
    (sum, p) => sum + p.interPartyRequests.filter((r) => r.status !== "FULFILLED").length,
    0
  );
  const pendingDocs = projects.reduce(
    (sum, p) => sum + p.documents.filter((d) => d.status === "REQUESTED").length,
    0
  );
  const dueBills = projects.reduce(
    (sum, p) =>
      sum +
      p.portfolioRecords.filter((r) => r.recordType === "OPERATING_BILL" && r.status === "DUE")
        .length,
    0
  );
  const openMilestones = projects.reduce(
    (sum, p) => sum + p.milestones.filter((m) => m.status !== "COMPLETED").length,
    0
  );
  const totalOpenTasks = openPeerRequests + pendingDocs + dueBills + openMilestones;

  // Build prioritized clickable Next Steps across the portfolio
  const nextSteps: { label: string; meta: string; href: string }[] = [];

  for (const p of projects) {
    const reviewBids = p.requirements.reduce(
      (sum, r) =>
        sum + r.bids.filter((b) => b.status === "SUBMITTED" || b.status === "SHORTLISTED").length,
      0
    );
    if (reviewBids > 0 && nextSteps.length < 2) {
      nextSteps.push({
        label: `Review ${reviewBids} active bid${reviewBids === 1 ? "" : "s"}`,
        meta: p.name.split("—")[0].trim(),
        href: `/projects/${p.id}?tab=bids`,
      });
    }
  }

  if (nextSteps.length < 2) {
    for (const p of projects) {
      const openReq = p.interPartyRequests.find((r) => r.status !== "FULFILLED");
      if (openReq && nextSteps.length < 2) {
        nextSteps.push({
          label: openReq.subject.replace(/^Request:\s*/i, ""),
          meta: p.name.split("—")[0].trim(),
          href: `/projects/${p.id}?tab=interparty`,
        });
      }
    }
  }

  if (nextSteps.length < 2) {
    const upcomingMs = projects
      .flatMap((p) =>
        p.milestones
          .filter((m) => m.status !== "COMPLETED")
          .map((m) => ({ ...m, projectId: p.id, projectName: p.name.split("—")[0].trim() }))
      )
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

    for (const ms of upcomingMs) {
      if (nextSteps.length >= 2) break;
      const d = daysUntil(ms.dueDate);
      nextSteps.push({
        label: ms.title,
        meta: `${ms.projectName} · ${d > 0 ? `due in ${d}d` : formatDate(ms.dueDate)}`,
        href: `/projects/${ms.projectId}?tab=closing`,
      });
    }
  }

  const firstTaskProject =
    projects.find(
      (p) =>
        p.interPartyRequests.some((r) => r.status !== "FULFILLED") ||
        p.documents.some((d) => d.status === "REQUESTED") ||
        p.milestones.some((m) => m.status !== "COMPLETED")
    ) ?? projects[0];

  const dealTypeMap = Object.fromEntries(DEAL_TYPES.map((d) => [d.value, d.shortLabel]));
  const assetClassMap = Object.fromEntries(ASSET_CLASSES.map((a) => [a.value, a.label]));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Compact Portfolio Header — stats & properties lead the page */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-pine font-medium">
            Owner Portfolio
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
            Portfolio Overview
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/projects/new"
            id="hero-create-project-btn"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium bg-pine text-white hover:bg-pine-hover transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add Property / Project
          </Link>
          <Link
            href="/company"
            id="hero-owner-company-btn"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium bg-surface text-ink border border-hairline hover:border-pine hover:text-pine transition-colors"
          >
            <Users className="w-4 h-4 text-pine" />
            Company &amp; Team
          </Link>
          <Link
            href="/billing"
            id="hero-owner-billing-btn"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium bg-surface text-ink border border-hairline hover:border-pine hover:text-pine transition-colors"
          >
            <CreditCard className="w-4 h-4 text-pine" />
            Billing &amp; Plan
          </Link>
          <Link
            href="/marketplace"
            id="hero-marketplace-btn"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium bg-surface text-ink border border-hairline hover:border-border-strong transition-colors"
          >
            Marketplace
            <ArrowRight className="w-4 h-4 text-pine" />
          </Link>
          <Link
            href="/provider"
            id="hero-provider-portal-btn"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium bg-surface text-ink-secondary border border-hairline hover:text-ink transition-colors"
          >
            Provider Portal
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Portfolio-First Metrics Strip: Value, NOI, Tasks & Next Steps */}
      <section aria-label="Portfolio overview" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="arch-card rounded-lg p-5">
          <p className="text-xs uppercase tracking-wider text-ink-muted font-medium">
            Portfolio Asset Value
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-ink">
            {formatCurrency(totalVolume, "CAD", true)}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Across {projects.length} Canadian properties
          </p>
        </div>

        <div className="arch-card rounded-lg p-5">
          <p className="text-xs uppercase tracking-wider text-ink-muted font-medium">
            Verified In-Place NOI
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-pine">
            {formatCurrency(totalNoi, "CAD", true)}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Synced from uploaded rent rolls & leases
          </p>
        </div>

        {/* Tasks Card */}
        <div className="arch-card rounded-lg p-5 flex flex-col justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-wider text-ink-muted font-medium flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-brass" />
              Open Tasks
            </p>
            <p className="mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-ink">
              {totalOpenTasks}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-ink-secondary">
              {openPeerRequests} peer requests · {pendingDocs} pending docs · {dueBills} bills due
            </p>
            {firstTaskProject && (
              <Link
                href={`/projects/${firstTaskProject.id}?tab=closing`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline"
              >
                View closing tasks
                <ArrowRight className="w-3 h-3" />
              </Link>
            )}
          </div>
        </div>

        {/* Next Steps Card */}
        <div className="arch-card rounded-lg p-5 flex flex-col justify-between gap-2.5">
          <p className="text-xs uppercase tracking-wider text-ink-muted font-medium flex items-center gap-1.5">
            <ListChecks className="w-3.5 h-3.5 text-pine" />
            Next Steps
          </p>
          {nextSteps.length === 0 ? (
            <p className="text-xs text-ink-secondary">All active deal actions are up to date.</p>
          ) : (
            <div className="space-y-2">
              {nextSteps.map((step, idx) => (
                <Link
                  key={`${step.href}-${idx}`}
                  href={step.href}
                  className="group flex items-start justify-between gap-2 text-xs leading-snug"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-ink group-hover:text-pine truncate">
                      {step.label}
                    </p>
                    <p className="text-[11px] text-ink-muted truncate">{step.meta}</p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-ink-muted group-hover:text-pine shrink-0 mt-0.5" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Unified Action Queue: Waiting On Me vs Waiting On Others */}
      {(waitingOnMe.length > 0 || waitingOnOthers.length > 0) && (
        <section
          aria-label="Action queues"
          className="grid grid-cols-1 lg:grid-cols-2 gap-4"
        >
          <div className="arch-card rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase tracking-wider text-brass font-semibold">
                Waiting On Me ({waitingOnMe.length})
              </p>
              <span className="text-[11px] text-ink-muted">
                Change orders, owner CPs, doc/lease expiries
              </span>
            </div>
            {waitingOnMe.length === 0 ? (
              <p className="text-xs text-ink-muted">Nothing waiting on you right now.</p>
            ) : (
              <div className="divide-y divide-hairline">
                {waitingOnMe.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="py-2 flex items-center justify-between gap-2 text-xs group"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-brass-soft text-brass font-semibold mr-1.5">
                        {item.category}
                      </span>
                      <span className="font-semibold text-ink group-hover:text-pine">
                        {item.title}
                      </span>
                      <span className="text-[11px] text-ink-muted ml-1.5">
                        · {item.projectName} ({item.meta})
                      </span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-ink-muted group-hover:text-pine shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="arch-card rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase tracking-wider text-pine font-semibold">
                Waiting On Others ({waitingOnOthers.length})
              </p>
              <span className="text-[11px] text-ink-muted">
                Consultant RFIs, blocking CPs, external packages
              </span>
            </div>
            {waitingOnOthers.length === 0 ? (
              <p className="text-xs text-ink-muted">No pending items waiting on other parties.</p>
            ) : (
              <div className="divide-y divide-hairline">
                {waitingOnOthers.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="py-2 flex items-center justify-between gap-2 text-xs group"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-subtle text-ink-secondary font-semibold mr-1.5">
                        {item.category}
                      </span>
                      <span className="font-semibold text-ink group-hover:text-pine">
                        {item.title}
                      </span>
                      <span className="text-[11px] text-ink-muted ml-1.5">
                        · {item.projectName} ({item.meta})
                      </span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-ink-muted group-hover:text-pine shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Active Portfolio Assets */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-ink">Properties &amp; Projects ({projects.length})</h2>
          </div>
          <div className="hidden sm:flex items-center gap-4 shrink-0">
            <Link
              href="/guarantors"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-pine hover:underline"
            >
              Guarantor Profiles
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-pine hover:underline"
            >
              Browse Canadian Providers ({providerCount})
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {projects.map((project) => {
            const reqTotal = project.requirements.length;
            const reqAwarded = project.requirements.filter((r) => r.status === "AWARDED").length;
            const openBidsCount = project.requirements.reduce(
              (sum, r) =>
                sum +
                r.bids.filter((b) => b.status === "SUBMITTED" || b.status === "SHORTLISTED").length,
              0
            );
            const connectedPartyIds = new Set<string>();
            project.requirements.forEach((r) => {
              r.bids.forEach((b) => connectedPartyIds.add(b.providerId));
              r.invitations.forEach((i) => connectedPartyIds.add(i.providerId));
            });

            const leaseCount = project.portfolioRecords.filter(
              (r) => r.recordType === "LEASE"
            ).length;
            const billCount = project.portfolioRecords.filter(
              (r) => r.recordType === "OPERATING_BILL"
            ).length;
            const handoffCount = project.interPartyRequests.length;
            const daysLeft = daysUntil(project.targetCloseDate);

            return (
              <article
                key={project.id}
                className="arch-card arch-card-hover rounded-xl overflow-hidden flex flex-col"
              >
                {/* Architectural image banner */}
                <Link
                  href={`/projects/${project.id}`}
                  className="relative block h-44 bg-subtle overflow-hidden group"
                >
                  {project.imageUrl && (
                    <img
                      src={project.imageUrl}
                      alt={project.name}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                  <div className="absolute top-3 left-4 right-4 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium px-2.5 py-1 rounded bg-black/55 text-white backdrop-blur-xs">
                      {project.code}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-mono uppercase px-2 py-0.5 rounded backdrop-blur-xs ${
                          project.partyVisibilityMode === "CONNECTED"
                            ? "bg-pine/85 text-white"
                            : "bg-black/65 text-[#f0d8a8]"
                        }`}
                      >
                        {project.partyVisibilityMode === "CONNECTED" ? (
                          <Network className="w-3 h-3" />
                        ) : (
                          <EyeOff className="w-3 h-3" />
                        )}
                        {project.partyVisibilityMode === "CONNECTED"
                          ? "Connected Network"
                          : project.partyVisibilityMode === "PM_MEDIATED"
                            ? "PM-Mediated"
                            : "Blind / Private"}
                      </span>
                      <StatusBadge status={project.status} className="shadow-xs" />
                    </div>
                  </div>
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <p className="text-xs font-medium text-white/85 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      {project.address}, {project.city}, {project.region}
                    </p>
                    <h3 className="mt-0.5 text-xl font-semibold leading-snug tracking-tight">
                      {project.name}
                    </h3>
                  </div>
                </Link>

                {/* Body */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                      {(() => {
                        const cls = classifyProject(project);
                        return (
                          <>
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                cls.isNewBuildLand
                                  ? "bg-brass-soft text-brass"
                                  : "bg-pine-soft text-pine"
                              }`}
                            >
                              {cls.shortBadge}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded font-mono text-[10px] uppercase font-semibold ${
                                cls.closingPhase === "POST_CLOSE"
                                  ? "bg-pine text-white"
                                  : "bg-canvas text-ink border border-hairline"
                              }`}
                            >
                              {cls.closingBadge}
                            </span>
                          </>
                        );
                      })()}
                      <span className="px-2 py-0.5 rounded bg-subtle text-ink font-medium border border-hairline">
                        {assetClassMap[project.assetClass] ?? project.assetClass}
                      </span>
                      {(project.developmentManagementMode === "OWNER_LED" ||
                        project.developmentManagementMode === "CO_DEVELOPMENT" ||
                        project.developmentManagerName) && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-brass font-medium">
                          <HardHat className="w-3 h-3" />
                          {project.developmentManagementMode === "OWNER_LED"
                            ? "DM: Owner-Led"
                            : project.developmentManagementMode === "CO_DEVELOPMENT"
                              ? `Co-DM: Owner + ${project.developmentManagerContact || project.developmentManagerName || "DM"}`
                              : `DM: ${project.developmentManagerContact || project.developmentManagerName}`}
                        </span>
                      )}
                      {project.propertyManagerName && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-pine font-medium">
                          <KeyRound className="w-3 h-3" />
                          PM: {project.propertyManagerContact || project.propertyManagerName}
                        </span>
                      )}
                    </div>

                    {/* Highlighted Portfolio Metrics Strip */}
                    <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-canvas border border-hairline">
                      <div>
                        <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
                          Asset Value
                        </p>
                        <p className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-ink">
                          {formatCurrency(project.purchasePrice, "CAD", true)}
                        </p>
                      </div>
                      <div className="border-l border-hairline pl-3">
                        <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
                          In-Place NOI
                        </p>
                        <p className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-pine">
                          {project.inPlaceNoi
                            ? formatCurrency(project.inPlaceNoi, "CAD", true)
                            : `${project.squareFeet.toLocaleString("en-CA")} SF`}
                        </p>
                      </div>
                      <div className="border-l border-hairline pl-3">
                        <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
                          Target Close
                        </p>
                        <p className="mt-0.5 text-sm font-medium tabular-nums text-ink flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                          <span>{daysLeft > 0 ? `${daysLeft}d` : formatDate(project.targetCloseDate)}</span>
                        </p>
                      </div>
                    </div>

                    {/* Portfolio Operations & Connected Parties Summary */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1">
                        <Receipt className="w-3.5 h-3.5 text-brass" />
                        {leaseCount} leases · {billCount} bills
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-pine" />
                        {connectedPartyIds.size} related parties ({reqAwarded}/{reqTotal} awarded)
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Network className="w-3.5 h-3.5 text-pine" />
                        {handoffCount} inter-party handoffs
                      </span>
                    </div>
                  </div>

                  {/* Quick jump footer */}
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-hairline">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      {(project.dealType === "GROUND_UP_DEVELOPMENT" ||
                        project.dealType === "VALUE_ADD_REHAB" ||
                        project.developmentManagementMode === "OWNER_LED" ||
                        project.developmentManagementMode === "CO_DEVELOPMENT" ||
                        project.developmentManagerName) && (
                        <Link
                          href={`/projects/${project.id}?tab=development`}
                          className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md bg-brass-soft text-brass border border-[#e4d3b3] hover:opacity-90 transition-opacity whitespace-nowrap"
                        >
                          <HardHat className="w-3 h-3 shrink-0" />
                          Dev Workflow
                        </Link>
                      )}
                      <Link
                        href={`/projects/${project.id}?tab=interparty`}
                        className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md bg-subtle text-ink hover:bg-muted transition-colors whitespace-nowrap"
                      >
                        <Shield className="w-3 h-3 text-pine shrink-0" />
                        Privacy &amp; Routing
                      </Link>
                      <Link
                        href={`/projects/${project.id}?tab=matching`}
                        className="text-[11px] font-medium px-2 py-1 rounded-md bg-canvas border border-hairline text-ink-secondary hover:text-ink transition-colors whitespace-nowrap"
                      >
                        Match Parties
                      </Link>
                      {openBidsCount > 0 && (
                        <Link
                          href={`/projects/${project.id}?tab=bids`}
                          className="text-[11px] font-medium px-2 py-1 rounded-md bg-brass-soft text-brass border border-[#e4d3b3] whitespace-nowrap"
                        >
                          Bids ({openBidsCount})
                        </Link>
                      )}
                    </div>
                    <Link
                      href={`/projects/${project.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-pine hover:text-pine-hover shrink-0 whitespace-nowrap"
                    >
                      Open Portfolio Vault
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* How Archeon Works — platform explanation (kept below the portfolio) */}
      <section aria-label="How Archeon works" className="pt-8 border-t border-hairline space-y-1.5">
        <p className="text-xs font-mono uppercase tracking-[0.16em] text-pine font-medium">
          How Archeon Works · Canadian CRE Owner Portfolio &amp; Connected Specialist Network
        </p>
        <p className="text-sm text-ink-secondary leading-relaxed max-w-3xl">
          Centralize properties, leases, operating bills, and file permissions in one owner portal.
          Authorize your Property Manager to upload on your behalf, and let lenders, planners,
          architects, appraisers, environmental engineers, and quantity surveyors exchange
          deliverables automatically under your privacy rules.
        </p>
      </section>

      {/* Four-Role Architecture Strip: Owner + Development Manager + Property Manager + Specialists */}
      <section aria-label="Platform roles" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 -mt-4">
        <div className="arch-card rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-pine font-medium">
              01 · Property Owners
            </span>
            <h2 className="text-base font-semibold text-ink">
              Portfolio vault, privacy controls & deal governance
            </h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Manage every commercial asset, decide whether parties see each other (Connected, PM-Mediated, or Blind), and set per-file viewing, download, and sharing permissions.
            </p>
          </div>
          <Link
            href="/projects/new"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine hover:text-pine-hover"
          >
            Add a Property to Portfolio
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="arch-card rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-brass font-medium">
              02 · Development Managers
            </span>
            <h2 className="text-base font-semibold text-ink">
              Building development phases, permits &amp; PQS draws
            </h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Separate from Property Management: coordinate land feasibility, OPA/ZBA rezoning, Site Plan &amp; Building Permits, GC tenders, monthly lender draws, and occupancy handover.
            </p>
          </div>
          <Link
            href="/development-manager"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine hover:text-pine-hover"
          >
            Open Development Manager Workflow
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="arch-card rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#28594b] font-medium">
              03 · Property Managers
            </span>
            <h2 className="text-base font-semibold text-ink">
              Stabilized asset operations, leases &amp; bills
            </h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Operate stabilized buildings on behalf of the owner: view related parties and upload executed leases, rent rolls, property tax, and operating bills directly to the vault.
            </p>
          </div>
          <Link
            href="/signup?role=provider&category=PROPERTY_MANAGER"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine hover:text-pine-hover"
          >
            Sign up as Property Manager
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="arch-card rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-pine font-medium">
              04 · Connected Specialists
            </span>
            <h2 className="text-base font-semibold text-ink">
              Auto-routed reports & cross-provider requests
            </h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Planners route zoning approvals to Lender & Architect; QS costing reports, ESAs, and AACI appraisals go straight to the Lender — and related parties can request items from each other.
            </p>
          </div>
          <Link
            href="/provider"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine hover:text-pine-hover"
          >
            Open Service Provider Portal
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* Auto-Routing Flow Summary */}
      <section className="arch-card rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.14em] text-pine">
              Inter-Party Connected Workflows
            </p>
            <h2 className="text-base font-semibold text-ink mt-0.5">
              Automatic handoffs built for Canadian commercial real estate teams
            </h2>
          </div>
          <Building2 className="w-5 h-5 text-ink-muted hidden sm:block" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            {
              from: "Land Planner",
              item: "Zoning Approval Notes",
              to: "Lender + Architect",
            },
            {
              from: "Quantity Surveyor",
              item: "PQS Costing Report",
              to: "Lender + Architect",
            },
            {
              from: "Environmental (ESA)",
              item: "Phase I / II ESA Report",
              to: "Lender + Legal Counsel",
            },
            {
              from: "AACI Appraiser",
              item: "Valuation Appraisal",
              to: "Lender Underwriting",
            },
          ].map((flow) => (
            <div
              key={flow.item}
              className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1"
            >
              <span className="text-[10px] font-mono uppercase text-ink-muted">{flow.from}</span>
              <p className="font-semibold text-ink flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-pine shrink-0" />
                {flow.item}
              </p>
              <p className="text-[11px] font-medium text-pine flex items-center gap-1">
                <ArrowRight className="w-3 h-3 shrink-0" />
                Auto-routed to {flow.to}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
