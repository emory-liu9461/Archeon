import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { buildConsultantWorkItem } from "@/lib/consultant-playbook";
import type { PortfolioConsultantEntry } from "@/components/ConsultantsHubClient";
import { ConsultantsMarketplaceHub } from "@/components/ConsultantsMarketplaceHub";

export const dynamic = "force-dynamic";

export default async function ConsultantsPage() {
  const projects = await prisma.project.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      requirements: {
        orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
        include: {
          invitations: { select: { id: true } },
          bids: {
            include: {
              provider: {
                select: {
                  name: true,
                  contactName: true,
                  contactEmail: true,
                },
              },
            },
          },
        },
      },
      documents: true,
      milestones: { orderBy: { dueDate: "asc" } },
      interPartyRequests: { orderBy: { createdAt: "desc" } },
    },
  });

  const entries: PortfolioConsultantEntry[] = [];

  for (const project of projects) {
    const serializedDocs = project.documents.map((d) => ({
      id: d.id,
      docType: d.docType,
      title: d.title,
      status: d.status,
      fileName: d.fileName,
      relevantCategories: d.relevantCategories,
      autoRoutedTo: d.autoRoutedTo,
      shareWithInvited: d.shareWithInvited,
      accessScope: d.accessScope,
      sourceCategory: d.sourceCategory,
    }));

    const serializedMilestones = project.milestones.map((m) => ({
      id: m.id,
      requirementId: m.requirementId,
      title: m.title,
      phase: m.phase,
      ownerName: m.ownerName,
      status: m.status,
      dueDate: m.dueDate.toISOString(),
      notes: m.notes,
    }));

    const serializedReqs = project.requirements.map((r) => ({
      id: r.id,
      category: r.category,
      status: r.status,
      consultantProgress: r.consultantProgress,
    }));

    for (const req of project.requirements) {
      const item = buildConsultantWorkItem({
        requirement: {
          id: req.id,
          category: req.category,
          title: req.title,
          priority: req.priority,
          status: req.status,
          scopeSummary: req.scopeSummary,
          targetBudget: req.targetBudget,
          dueDate: req.dueDate ? req.dueDate.toISOString() : null,
          awardedBidId: req.awardedBidId,
          assignedFirmName: req.assignedFirmName,
          assignedContactName: req.assignedContactName,
          assignedContactEmail: req.assignedContactEmail,
          assignedDeliverables: req.assignedDeliverables,
          neededInputsNote: req.neededInputsNote,
          consultantProgress: req.consultantProgress,
          providerRequestedChecklist: req.providerRequestedChecklist,
          invitations: req.invitations,
          bids: req.bids,
        },
        project: {
          dealType: project.dealType,
          status: project.status,
          defaultFileAccess: project.defaultFileAccess,
          requirements: serializedReqs,
          documents: serializedDocs,
          milestones: serializedMilestones,
          interPartyRequests: project.interPartyRequests,
        },
      });

      entries.push({
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        projectCity: project.city,
        projectRegion: project.region,
        projectStatus: project.status,
        item,
      });
    }
  }

  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-sm text-ink-muted">
          Loading Consultants &amp; Marketplace...
        </div>
      }
    >
      <ConsultantsMarketplaceHub
        initialEntries={entries}
        projects={projects.map((p) => ({
          id: p.id,
          name: p.name,
          status: p.status,
          city: p.city,
          region: p.region,
        }))}
        defaultTab="browse"
      />
    </Suspense>
  );
}
