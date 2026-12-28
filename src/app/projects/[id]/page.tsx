import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { scoreProviderForRequirement } from "@/lib/matching";
import { ProjectWorkspaceClient } from "@/components/project/ProjectWorkspaceClient";
import type { SerializedMatchResult, SerializedProject } from "@/components/project/types";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      requirements: {
        orderBy: { createdAt: "asc" },
        include: {
          invitations: {
            include: { provider: true },
            orderBy: { createdAt: "desc" },
          },
          bids: {
            include: { provider: true },
            orderBy: { createdAt: "desc" },
          },
        },
      },
      milestones: {
        orderBy: { dueDate: "asc" },
      },
      notes: {
        orderBy: { createdAt: "desc" },
      },
      documents: {
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        include: {
          versions: {
            orderBy: { versionNumber: "desc" },
          },
          approvals: {
            orderBy: { signedAt: "desc" },
          },
        },
      },
      interPartyRequests: {
        orderBy: { createdAt: "desc" },
      },
      portfolioRecords: {
        orderBy: { createdAt: "desc" },
      },
      accessRequests: {
        orderBy: { createdAt: "desc" },
      },
      projectGuarantors: {
        orderBy: { createdAt: "asc" },
        include: { guarantor: true },
      },
      externalSharePackages: {
        orderBy: { createdAt: "desc" },
      },
      developmentWorkItems: {
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      },
      phaseGateSignOffs: {
        orderBy: { signedAt: "desc" },
      },
      constructionDraws: {
        orderBy: { drawNumber: "desc" },
      },
      changeOrders: {
        orderBy: { createdAt: "desc" },
      },
      rfiSubmittals: {
        orderBy: [{ status: "asc" }, { dueDate: "asc" }],
      },
      closingConditions: {
        orderBy: [{ code: "asc" }, { createdAt: "asc" }],
      },
      capexProjects: {
        orderBy: { createdAt: "desc" },
      },
      documentApprovals: {
        orderBy: { signedAt: "desc" },
      },
      lifecycleSteps: {
        orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
      },
      cloudConnections: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!project) {
    notFound();
  }

  const allProviders = await prisma.provider.findMany();
  const matchesByRequirement: Record<string, SerializedMatchResult[]> = {};

  for (const reqItem of project.requirements) {
    const invitedIds = new Set(reqItem.invitations.map((i) => i.providerId));
    const bidIds = new Set(reqItem.bids.map((b) => b.providerId));

    const scored = allProviders
      .map((provider) =>
        scoreProviderForRequirement(provider, project, reqItem, {
          alreadyInvited: invitedIds.has(provider.id),
          hasBid: bidIds.has(provider.id),
        })
      )
      .filter((m): m is NonNullable<typeof m> => m !== null)
      .sort((a, b) => b.score - a.score);

    matchesByRequirement[reqItem.id] = JSON.parse(JSON.stringify(scored));
  }

  const serializedProject: SerializedProject = JSON.parse(JSON.stringify(project));

  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto p-8 text-sm text-ink-muted">Loading deal room...</div>}>
      <ProjectWorkspaceClient
        initialProject={serializedProject}
        initialMatches={matchesByRequirement}
      />
    </Suspense>
  );
}
