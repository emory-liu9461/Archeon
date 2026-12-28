import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { scoreProviderForRequirement } from "@/lib/matching";
import {
  itemizedExpenses,
  itemizedIncome,
  normalizeStatisticsDetail,
  sumLines,
} from "@/lib/project-statistics-detail";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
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
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const allProviders = await prisma.provider.findMany();

    const matchesByRequirement: Record<
      string,
      ReturnType<typeof scoreProviderForRequirement>[]
    > = {};

    for (const reqItem of project.requirements) {
      const invitedIds = new Set(reqItem.invitations.map((inv) => inv.providerId));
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

      matchesByRequirement[reqItem.id] = scored;
    }

    return NextResponse.json({ project, matchesByRequirement });
  } catch (error) {
    console.error("GET /api/projects/[id] error:", error);
    return NextResponse.json({ error: "Failed to fetch project details" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const updateData: Record<string, unknown> = {};
    if (body.status) {
      updateData.status = String(body.status);
      if (body.status === "CLOSED" && body.closingPhase === undefined) {
        updateData.closingPhase = "POST_CLOSE";
      }
    }
    if (body.closingPhase === "PRE_CLOSE" || body.closingPhase === "POST_CLOSE") {
      updateData.closingPhase = body.closingPhase;
    }
    if (body.targetCloseDate) updateData.targetCloseDate = new Date(body.targetCloseDate);
    if (typeof body.description === "string") updateData.description = body.description;

    // Owner Privacy, Visibility & File Sharing Governance fields
    if (
      body.partyVisibilityMode === "CONNECTED" ||
      body.partyVisibilityMode === "PM_MEDIATED" ||
      body.partyVisibilityMode === "BLIND"
    ) {
      updateData.partyVisibilityMode = body.partyVisibilityMode;
      // When switching to BLIND, default direct contact off unless explicitly passed
      if (body.partyVisibilityMode === "BLIND" && body.allowInterPartyContact === undefined) {
        updateData.allowInterPartyContact = false;
      }
      if (body.partyVisibilityMode === "CONNECTED" && body.allowInterPartyContact === undefined) {
        updateData.allowInterPartyContact = true;
      }
    }
    if (typeof body.allowInterPartyContact === "boolean") {
      updateData.allowInterPartyContact = body.allowInterPartyContact;
    }
    if (typeof body.allowCrossProviderRequests === "boolean") {
      updateData.allowCrossProviderRequests = body.allowCrossProviderRequests;
    }
    if (typeof body.allowPmUploads === "boolean") {
      updateData.allowPmUploads = body.allowPmUploads;
    }
    if (typeof body.autoRouteDeliverables === "boolean") {
      updateData.autoRouteDeliverables = body.autoRouteDeliverables;
    }
    if (
      body.defaultFileAccess === "DISCIPLINE_SCOPED" ||
      body.defaultFileAccess === "ALL_PARTIES" ||
      body.defaultFileAccess === "OWNER_ONLY"
    ) {
      updateData.defaultFileAccess = body.defaultFileAccess;
    }
    if (
      body.marketDisclosureLevel === "ANONYMOUS_TEASER" ||
      body.marketDisclosureLevel === "SUMMARY_LISTING" ||
      body.marketDisclosureLevel === "FULL_PUBLIC" ||
      body.marketDisclosureLevel === "CUSTOM"
    ) {
      updateData.marketDisclosureLevel = body.marketDisclosureLevel;
    }
    if (typeof body.showOwnerNameToMarket === "boolean") {
      updateData.showOwnerNameToMarket = body.showOwnerNameToMarket;
    }
    if (typeof body.showProjectNameToMarket === "boolean") {
      updateData.showProjectNameToMarket = body.showProjectNameToMarket;
    }
    if (typeof body.showAddressToMarket === "boolean") {
      updateData.showAddressToMarket = body.showAddressToMarket;
    }
    if (typeof body.showDetailedStatsToMarket === "boolean") {
      updateData.showDetailedStatsToMarket = body.showDetailedStatsToMarket;
    }
    if (
      body.infoRequestUnlockLevel === "PROJECT_DETAILS" ||
      body.infoRequestUnlockLevel === "FULL_DATA"
    ) {
      updateData.infoRequestUnlockLevel = body.infoRequestUnlockLevel;
    }
    if (typeof body.propertyManagerName === "string") {
      updateData.propertyManagerName = body.propertyManagerName.trim() || null;
    }
    if (typeof body.propertyManagerContact === "string") {
      updateData.propertyManagerContact = body.propertyManagerContact.trim() || null;
    }
    if (typeof body.propertyManagerEmail === "string") {
      updateData.propertyManagerEmail = body.propertyManagerEmail.trim() || null;
    }
    if (
      body.developmentManagementMode === "OWNER_LED" ||
      body.developmentManagementMode === "CO_DEVELOPMENT" ||
      body.developmentManagementMode === "EXTERNAL_DM"
    ) {
      updateData.developmentManagementMode = body.developmentManagementMode;
    }
    if (typeof body.developmentManagerName === "string") {
      updateData.developmentManagerName = body.developmentManagerName.trim() || null;
    }
    if (typeof body.developmentManagerContact === "string") {
      updateData.developmentManagerContact = body.developmentManagerContact.trim() || null;
    }
    if (typeof body.developmentManagerEmail === "string") {
      updateData.developmentManagerEmail = body.developmentManagerEmail.trim() || null;
    }
    if (typeof body.allowDmUploads === "boolean") {
      updateData.allowDmUploads = body.allowDmUploads;
    }
    if (
      body.developmentPhase === "PRE_DEVELOPMENT" ||
      body.developmentPhase === "ENTITLEMENTS_REZONING" ||
      body.developmentPhase === "SITE_PLAN_PERMITS" ||
      body.developmentPhase === "FINANCING_TENDERING" ||
      body.developmentPhase === "CONSTRUCTION_DRAWS" ||
      body.developmentPhase === "OCCUPANCY_HANDOVER"
    ) {
      updateData.developmentPhase = body.developmentPhase;
    }

    // General Project Statistics: Capital Stack, Projected Income/OpEx & Construction Budget
    const numOrNull = (val: unknown): number | null | undefined => {
      if (val === undefined) return undefined;
      if (val === null || val === "") return null;
      const n = Number(val);
      return Number.isFinite(n) ? n : null;
    };

    if (body.capitalStackMode === "PROJECTED" || body.capitalStackMode === "ACTUAL") {
      updateData.capitalStackMode = body.capitalStackMode;
    }
    const numericFields = [
      "purchasePrice",
      "loanAmount",
      "squareFeet",
      "lotAreaSqFt",
      "storeys",
      "units",
      "inPlaceNoi",
      "occupancyPct",
      "waltYears",
      "seniorDebtAmount",
      "seniorDebtRate",
      "mezzanineDebtAmount",
      "preferredEquityAmount",
      "sponsorEquityAmount",
      "projectedGrossIncome",
      "vacancyRatePct",
      "projectedOperatingExpenses",
      "projectedNoi",
      "exitCapRatePct",
      "landAcquisitionCost",
      "hardCosts",
      "softCosts",
      "financingCarryCosts",
      "contingencyAmount",
    ] as const;

    for (const field of numericFields) {
      const parsed = numOrNull(body[field]);
      if (parsed !== undefined) {
        if (field === "purchasePrice" || field === "loanAmount" || field === "squareFeet") {
          if (parsed !== null && parsed >= 0) {
            updateData[field] = field === "squareFeet" ? Math.round(parsed) : parsed;
          }
        } else if (field === "lotAreaSqFt" || field === "storeys" || field === "units") {
          updateData[field] = parsed !== null ? Math.round(parsed) : null;
        } else {
          updateData[field] = parsed;
        }
      }
    }
    if (typeof body.zoningCode === "string") {
      updateData.zoningCode = body.zoningCode.trim() || null;
    }
    if (body.statisticsDetail !== undefined) {
      const detail = normalizeStatisticsDetail(body.statisticsDetail);
      updateData.statisticsDetail = JSON.stringify(detail);
      // Keep the single-line totals in sync with the itemized categories so listings,
      // matching and exports that read the totals stay consistent.
      const incomeLines = itemizedIncome(detail);
      const expenseLines = itemizedExpenses(detail);
      if (incomeLines.length > 0) updateData.projectedGrossIncome = sumLines(incomeLines);
      if (expenseLines.length > 0) updateData.projectedOperatingExpenses = sumLines(expenseLines);
    }
    if (typeof body.statsVerifiedFromDocs === "boolean") {
      updateData.statsVerifiedFromDocs = body.statsVerifiedFromDocs;
    }
    // Keep loanAmount synced if seniorDebtAmount was updated and loanAmount wasn't explicitly passed
    if (updateData.seniorDebtAmount !== undefined && updateData.loanAmount === undefined) {
      updateData.loanAmount =
        typeof updateData.seniorDebtAmount === "number" ? updateData.seniorDebtAmount : 0;
    }

    const updated = await prisma.project.update({
      where: { id },
      data: updateData,
    });

    if (
      body.partyVisibilityMode !== undefined ||
      body.allowInterPartyContact !== undefined ||
      body.defaultFileAccess !== undefined ||
      body.marketDisclosureLevel !== undefined ||
      body.showOwnerNameToMarket !== undefined ||
      body.showProjectNameToMarket !== undefined ||
      body.showAddressToMarket !== undefined ||
      body.showDetailedStatsToMarket !== undefined
    ) {
      await prisma.dealNote.create({
        data: {
          projectId: id,
          authorName: updated.sponsorContact,
          authorRole: "SPONSOR",
          content: `Updated privacy & governance settings: Market disclosure = ${updated.marketDisclosureLevel}, Party visibility = ${updated.partyVisibilityMode}, Default file sharing = ${updated.defaultFileAccess}.`,
        },
      });
    }

    return NextResponse.json({ project: updated });
  } catch (error) {
    console.error("PATCH /api/projects/[id] error:", error);
    return NextResponse.json({ error: "Failed to update project" }, { status: 500 });
  }
}
