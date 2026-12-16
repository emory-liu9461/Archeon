import Link from "next/link";
import { ArrowRight, Building2, Calendar, CheckCircle2, FileText, MapPin, Plus, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { DEAL_TYPES, ASSET_CLASSES, daysUntil, formatCurrency, formatDate } from "@/lib/constants";
import { StatusBadge } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [projects, providerCount] = await Promise.all([
    prisma.project.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        requirements: {
          include: {
            bids: { select: { id: true, status: true } },
            invitations: { select: { id: true, status: true } },
          },
        },
        milestones: { select: { id: true, status: true } },
      },
    }),
    prisma.provider.count(),
  ]);

  const totalVolume = projects.reduce((sum, p) => sum + p.purchasePrice, 0);
  const totalRequirements = projects.reduce((sum, p) => sum + p.requirements.length, 0);
  const awardedRequirements = projects.reduce(
    (sum, p) => sum + p.requirements.filter((r) => r.status === "AWARDED").length,
    0
  );
  const activeBids = projects.reduce(
    (sum, p) =>
      sum +
      p.requirements.reduce(
        (bSum, r) => bSum + r.bids.filter((b) => b.status === "SUBMITTED" || b.status === "SHORTLISTED").length,
        0
      ),
    0
  );

  const dealTypeMap = Object.fromEntries(DEAL_TYPES.map((d) => [d.value, d.shortLabel]));
  const assetClassMap = Object.fromEntries(ASSET_CLASSES.map((a) => [a.value, a.label]));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      {/* Editorial Hero Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-hairline">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-pine font-medium">
            Canadian Commercial Real Estate · Deal-Team Orchestration
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl text-ink leading-[1.06]">
            Assemble every specialist your commercial deal requires.
          </h1>
          <p className="text-[15px] text-ink-secondary leading-relaxed">
            Auto-generate your provincial due diligence blueprint, match with vetted Canadian lenders,
            legal counsel, AACI appraisers, CSA environmental engineers, and planners, compare bids
            side-by-side, and track closing readiness in one deal room.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            href="/projects/new"
            id="hero-create-project-btn"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-sm font-medium bg-pine text-white hover:bg-pine-hover transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Enter Project (Owner Flow)
          </Link>
          <Link
            href="/provider"
            id="hero-provider-portal-btn"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium bg-surface text-ink border border-hairline hover:border-border-strong transition-colors"
          >
            Service Provider Flow
            <ArrowRight className="w-4 h-4 text-ink-muted" />
          </Link>
        </div>
      </section>

      {/* Two-Sided Platform Entry Strip */}
      <section aria-label="Two-sided workflow" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="arch-card rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-pine font-medium">
              Side 01 · Project Owners & Sponsors
            </span>
            <h2 className="text-base font-semibold text-ink">
              Enter your ongoing project — get matched to every specialist it needs
            </h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Select Existing Commercial, Industrial, or Residential Development Land and enter site/building statistics (lot area, GFA, FSR, storeys). Archeon suggests required lawyers, insurance, lenders, appraisers, architects, and planners with live match counts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/projects/new"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine hover:text-pine-hover"
            >
              Enter a New Project & Match Parties
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/signup?role=owner"
              className="text-xs font-medium text-ink-secondary hover:text-ink underline underline-offset-2"
            >
              Sign up as Project Owner
            </Link>
          </div>
        </div>

        <div className="arch-card rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-brass font-medium">
              Side 02 · Canadian Service Providers
            </span>
            <h2 className="text-base font-semibold text-ink">
              Declare your services — see every project type & active deal that fits
            </h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              View the services your firm provides, provincial coverage, and deal-size appetite alongside the exact project types and live Canadian deals needing your expertise — then submit normalized term sheets or fee proposals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/provider"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine hover:text-pine-hover"
            >
              Open Service Provider Portal
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/signup?role=provider"
              className="text-xs font-medium text-ink-secondary hover:text-ink underline underline-offset-2"
            >
              Sign up as Service Provider
            </Link>
          </div>
        </div>
      </section>

      {/* Institutional Metrics Strip */}
      <section aria-label="Platform summary" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="arch-card rounded-lg p-5">
          <p className="text-xs uppercase tracking-wider text-ink-muted font-medium">
            Active Pipeline Volume
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-ink">
            {formatCurrency(totalVolume, "CAD", true)}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Across {projects.length} active Canadian mandates
          </p>
        </div>

        <div className="arch-card rounded-lg p-5">
          <p className="text-xs uppercase tracking-wider text-ink-muted font-medium">
            Bids Ready to Compare
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-brass">
            {activeBids}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Lender term sheets & advisory quotes
          </p>
        </div>

        <div className="arch-card rounded-lg p-5">
          <p className="text-xs uppercase tracking-wider text-ink-muted font-medium">
            Service Mandates Filled
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-pine">
            {awardedRequirements}
            <span className="text-base text-ink-muted font-normal"> / {totalRequirements}</span>
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Engaged across active deal teams
          </p>
        </div>

        <div className="arch-card rounded-lg p-5">
          <p className="text-xs uppercase tracking-wider text-ink-muted font-medium">
            Vetted Canadian Network
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-ink">
            {providerCount}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Firms across 12 CRE disciplines
          </p>
        </div>
      </section>

      {/* Active Projects */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-ink">Active Commercial Projects</h2>
            <p className="text-sm text-ink-secondary">
              Select a deal room to match ancillary providers, compare competing quotes, or manage closing milestones.
            </p>
          </div>
          <Link
            href="/marketplace"
            className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-pine hover:underline"
          >
            Browse Canadian Provider Directory
            <ArrowRight className="w-4 h-4" />
          </Link>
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
            const msDone = project.milestones.filter((m) => m.status === "COMPLETED").length;
            const msTotal = project.milestones.length;
            const readinessPct =
              reqTotal + msTotal > 0
                ? Math.round(((reqAwarded + msDone) / (reqTotal + msTotal)) * 100)
                : 0;
            const ltv =
              project.purchasePrice > 0 && project.loanAmount > 0
                ? Math.round((project.loanAmount / project.purchasePrice) * 100)
                : 0;
            const daysLeft = daysUntil(project.targetCloseDate);

            return (
              <article
                key={project.id}
                className="arch-card arch-card-hover rounded-xl overflow-hidden flex flex-col"
              >
                {/* Architectural image banner */}
                <Link href={`/projects/${project.id}`} className="relative block h-48 bg-subtle overflow-hidden group">
                  {project.imageUrl && (
                    <img
                      src={project.imageUrl}
                      alt={project.name}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                  <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium px-2.5 py-1 rounded bg-black/55 text-white backdrop-blur-xs">
                      {project.code}
                    </span>
                    <StatusBadge status={project.status} className="shadow-xs" />
                  </div>
                  <div className="absolute bottom-3.5 left-4 right-4 text-white">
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
                <div className="p-5 flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                      <span className="px-2.5 py-0.5 rounded bg-subtle text-ink font-medium border border-hairline">
                        {dealTypeMap[project.dealType] ?? project.dealType}
                      </span>
                      <span className="px-2.5 py-0.5 rounded bg-surface text-ink-secondary border border-hairline">
                        {assetClassMap[project.assetClass] ?? project.assetClass}
                      </span>
                      <span className="text-ink-muted">·</span>
                      <span>Sponsor: {project.sponsorName}</span>
                    </div>

                    {/* Key financial metrics */}
                    <div className="grid grid-cols-3 gap-3 py-3 border-y border-hairline">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                          {project.dealType === "GROUND_UP_DEVELOPMENT" ? "Total Cost" : "Purchase Price"}
                        </p>
                        <p className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-ink">
                          {formatCurrency(project.purchasePrice, "CAD", true)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                          Target Debt
                        </p>
                        <p className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-ink">
                          {project.loanAmount > 0
                            ? `${formatCurrency(project.loanAmount, "CAD", true)} (${ltv}%)`
                            : "All-Cash"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                          Target Close
                        </p>
                        <p className="mt-0.5 text-sm font-medium tabular-nums text-ink flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                          <span>{daysLeft > 0 ? `${daysLeft}d` : formatDate(project.targetCloseDate)}</span>
                        </p>
                      </div>
                    </div>

                    {/* Deal-team & readiness bar */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-ink-secondary font-medium flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-pine" />
                          Deal Team: {reqAwarded} of {reqTotal} awarded
                        </span>
                        <span className="font-mono text-ink-muted tabular-nums">
                          {readinessPct}% ready
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-subtle overflow-hidden">
                        <div
                          className="h-full rounded-full bg-pine transition-all duration-300"
                          style={{ width: `${Math.max(8, readinessPct)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs text-ink-muted pt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <FileText className="w-3.5 h-3.5 text-brass" />
                          {openBidsCount > 0 ? (
                            <span className="text-brass font-medium">
                              {openBidsCount} active bid{openBidsCount === 1 ? "" : "s"} awaiting review
                            </span>
                          ) : (
                            <span>All active bids reviewed</span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-pine" />
                          {msDone}/{msTotal} milestones
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quick jump footer */}
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-hairline">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/projects/${project.id}?tab=matching`}
                        className="text-xs font-medium px-3 py-1.5 rounded-md bg-subtle text-ink hover:bg-muted transition-colors"
                      >
                        Match Providers
                      </Link>
                      {openBidsCount > 0 && (
                        <Link
                          href={`/projects/${project.id}?tab=bids`}
                          className="text-xs font-medium px-3 py-1.5 rounded-md bg-brass-soft text-brass border border-[#e4d3b3] hover:bg-[#efe3cd] transition-colors"
                        >
                          Compare Bids ({openBidsCount})
                        </Link>
                      )}
                    </div>
                    <Link
                      href={`/projects/${project.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-pine hover:text-pine-hover"
                    >
                      Open Deal Room
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Workflow Architecture Strip */}
      <section className="arch-card rounded-xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.14em] text-pine">How Archeon Works</p>
            <h2 className="text-lg font-semibold text-ink mt-0.5">
              One structured workflow from APS signing to mortgage funding
            </h2>
          </div>
          <Building2 className="w-5 h-5 text-ink-muted hidden sm:block" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: "01",
              title: "Auto-Service Blueprint",
              desc: "Select acquisition, development, value-add, or refinance in any Canadian province and generate the exact checklist of required lenders, lawyers, AACI appraisers, CSA ESAs, and planners.",
            },
            {
              step: "02",
              title: "Explainable Matching",
              desc: "Every service line scores vetted Canadian firms 0–100 on asset-class fit, deal-size appetite, provincial licensing, track record, and closing turnaround.",
            },
            {
              step: "03",
              title: "Normalized Bid Matrix",
              desc: "Compare lender term sheets (spreads over GoC/CMB/CORRA, LTV, amortization, recourse, annual debt service) and consultant fee proposals side-by-side.",
            },
            {
              step: "04",
              title: "Live Closing Room",
              desc: "Awarding a mandate automatically promotes the firm onto your deal team and populates discipline-specific closing milestones and reliance deliverables.",
            },
          ].map((item) => (
            <div key={item.step} className="space-y-2">
              <span className="font-mono text-xs font-medium text-pine bg-pine-soft px-2 py-0.5 rounded">
                {item.step}
              </span>
              <h3 className="text-sm font-semibold text-ink pt-1">{item.title}</h3>
              <p className="text-xs text-ink-secondary leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
