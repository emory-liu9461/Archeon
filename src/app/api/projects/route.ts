import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { generateServiceBlueprint } from "@/lib/service-blueprint";
import { generateDefaultProjectDocuments } from "@/lib/information-exchange";
import {
  inferDisclosureLevelFromFlags,
  redactProjectForViewer,
  type ViewerAccessTier,
} from "@/lib/project-privacy";
import type { AssetClass, DealType } from "@/lib/constants";

const createProjectSchema = z.object({
  name: z.string().min(3),
  sponsorName: z.string().min(2),
  sponsorContact: z.string().min(2),
  dealType: z.enum([
    "ACQUISITION",
    "REFINANCE",
    "GROUND_UP_DEVELOPMENT",
    "VALUE_ADD_REHAB",
    "DISPOSITION",
  ]),
  assetClass: z.enum([
    "MULTIFAMILY",
    "INDUSTRIAL",
    "OFFICE",
    "RETAIL",
    "MIXED_USE",
    "HOSPITALITY",
    "SELF_STORAGE",
    "DATA_CENTER",
  ]),
  propertyCategory: z.string().default("EXISTING_COMMERCIAL"),
  address: z.string().min(3),
  city: z.string().min(2),
  region: z.string().min(2),
  country: z.enum(["CA"]).default("CA"),
  currency: z.enum(["CAD"]).default("CAD"),
  purchasePrice: z.coerce.number().positive(),
  loanAmount: z.coerce.number().min(0).default(0),
  squareFeet: z.coerce.number().int().positive(),
  lotAreaSqFt: z.coerce.number().int().positive().nullable().optional(),
  storeys: z.coerce.number().int().positive().nullable().optional(),
  zoningCode: z.string().nullable().optional(),
  units: z.coerce.number().int().positive().nullable().optional(),
  inPlaceNoi: z.coerce.number().positive().nullable().optional(),
  occupancyPct: z.coerce.number().min(0).max(100).nullable().optional(),
  waltYears: z.coerce.number().min(0).nullable().optional(),
  statsVerifiedFromDocs: z.boolean().optional(),
  capitalStackMode: z.enum(["PROJECTED", "ACTUAL"]).optional(),
  seniorDebtAmount: z.coerce.number().min(0).nullable().optional(),
  seniorDebtRate: z.coerce.number().min(0).max(30).nullable().optional(),
  mezzanineDebtAmount: z.coerce.number().min(0).nullable().optional(),
  preferredEquityAmount: z.coerce.number().min(0).nullable().optional(),
  sponsorEquityAmount: z.coerce.number().min(0).nullable().optional(),
  projectedGrossIncome: z.coerce.number().min(0).nullable().optional(),
  vacancyRatePct: z.coerce.number().min(0).max(100).nullable().optional(),
  projectedOperatingExpenses: z.coerce.number().min(0).nullable().optional(),
  projectedNoi: z.coerce.number().min(0).nullable().optional(),
  exitCapRatePct: z.coerce.number().min(0).max(30).nullable().optional(),
  landAcquisitionCost: z.coerce.number().min(0).nullable().optional(),
  hardCosts: z.coerce.number().min(0).nullable().optional(),
  softCosts: z.coerce.number().min(0).nullable().optional(),
  financingCarryCosts: z.coerce.number().min(0).nullable().optional(),
  contingencyAmount: z.coerce.number().min(0).nullable().optional(),
  marketDisclosureLevel: z
    .enum(["ANONYMOUS_TEASER", "SUMMARY_LISTING", "FULL_PUBLIC", "CUSTOM"])
    .optional(),
  showOwnerNameToMarket: z.boolean().optional(),
  showProjectNameToMarket: z.boolean().optional(),
  showAddressToMarket: z.boolean().optional(),
  showDetailedStatsToMarket: z.boolean().optional(),
  infoRequestUnlockLevel: z.enum(["PROJECT_DETAILS", "FULL_DATA"]).optional(),
  targetCloseDate: z.string(),
  description: z.string().min(10),
  specialFlags: z.array(z.string()).default([]),
  imageUrl: z.string().optional(),
  closingPhase: z.enum(["DUE_DILIGENCE", "PRE_CLOSE", "POST_CLOSE"]).optional(),
  developmentManagementMode: z
    .enum(["OWNER_LED", "CO_DEVELOPMENT", "EXTERNAL_DM"])
    .optional(),
  developmentManagerName: z.string().nullable().optional(),
  developmentManagerContact: z.string().nullable().optional(),
  developmentManagerEmail: z.string().nullable().optional(),
  developmentPhase: z
    .enum([
      "PRE_DEVELOPMENT",
      "ENTITLEMENTS_REZONING",
      "SITE_PLAN_PERMITS",
      "FINANCING_TENDERING",
      "CONSTRUCTION_DRAWS",
      "OCCUPANCY_HANDOVER",
    ])
    .optional(),
  guarantorIds: z.array(z.string()).optional(),
  connectionsByCategory: z.record(z.string(), z.array(z.string())).optional(),
  requirements: z
    .array(
      z.object({
        category: z.string(),
        title: z.string(),
        priority: z.enum(["REQUIRED", "RECOMMENDED", "OPTIONAL"]),
        scopeSummary: z.string(),
        targetBudget: z.number().nullable().optional(),
        daysBeforeClose: z.number().optional(),
      })
    )
    .optional(),
});

const ASSET_FALLBACK_IMAGES: Record<string, string> = {
  MULTIFAMILY: "/images/toronto-multifamily.jpg",
  INDUSTRIAL: "/images/dallas-industrial.jpg",
  MIXED_USE: "/images/vancouver-mixeduse.jpg",
  OFFICE: "/images/chicago-adaptive.jpg",
  RETAIL: "/images/vancouver-mixeduse.jpg",
  HOSPITALITY: "/images/toronto-multifamily.jpg",
  SELF_STORAGE: "/images/dallas-industrial.jpg",
  DATA_CENTER: "/images/dallas-industrial.jpg",
};

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const audience = url.searchParams.get("audience"); // "market" applies Building Owner privacy redaction
    const queryProviderId = url.searchParams.get("providerId");
    const currentUser = await getCurrentUser();
    const viewerProviderId = queryProviderId || currentUser?.providerId || null;

    const projects = await prisma.project.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        requirements: {
          include: {
            bids: { select: { id: true, status: true, providerId: true } },
            invitations: { select: { id: true, status: true, providerId: true } },
          },
        },
        milestones: { select: { id: true, status: true } },
        accessRequests: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            providerId: true,
            requesterFirm: true,
            requesterEmail: true,
            status: true,
            grantedLevel: true,
          },
        },
      },
    });

    const shouldRedact =
      audience === "market" ||
      (audience !== "owner" && currentUser?.role === "SERVICE_PROVIDER");

    const responseProjects = projects.map((proj) => {
      if (!shouldRedact) {
        return redactProjectForViewer(proj, { accessTier: "OWNER" });
      }

      // Check this provider's exact disclosure tier on this project
      let isEngaged = false;
      let isInvited = false;
      if (viewerProviderId) {
        for (const r of proj.requirements) {
          if (r.bids.some((b) => b.providerId === viewerProviderId && b.status === "AWARDED")) {
            isEngaged = true;
          }
          if (r.invitations.some((inv) => inv.providerId === viewerProviderId)) {
            isInvited = true;
          }
        }
      }

      const matchingReq = proj.accessRequests.find(
        (ar) =>
          (viewerProviderId && ar.providerId === viewerProviderId) ||
          (currentUser?.email && ar.requesterEmail === currentUser.email)
      );

      let accessTier: ViewerAccessTier = "MARKET";
      if (isEngaged) {
        accessTier = "ENGAGED";
      } else if (matchingReq?.status === "APPROVED" || isInvited) {
        accessTier = "INFO_APPROVED";
      }

      return redactProjectForViewer(proj, {
        accessTier,
        requestStatus: (matchingReq?.status as "PENDING" | "APPROVED" | "DECLINED") ?? "NONE",
        grantedLevel:
          matchingReq?.status === "APPROVED"
            ? (matchingReq.grantedLevel as "INFO_APPROVED" | "FULL_DATA")
            : null,
      });
    });

    return NextResponse.json({ projects: responseProjects });
  } catch (error) {
    console.error("GET /api/projects error:", error);
    return NextResponse.json({ error: "Failed to fetch projects" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = createProjectSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const closeDate = new Date(data.targetCloseDate);
    const count = await prisma.project.count();
    const code = `ARC-2026-${101 + count + Math.floor(Math.random() * 20)}`;

    const selectedRequirements =
      data.requirements && data.requirements.length > 0
        ? data.requirements
        : generateServiceBlueprint({
            dealType: data.dealType as DealType,
            assetClass: data.assetClass as AssetClass,
            region: data.region,
            purchasePrice: data.purchasePrice,
            loanAmount: data.loanAmount,
            specialFlags: data.specialFlags,
          }).filter((item) => item.selectedByDefault);

    const connectionsMap = data.connectionsByCategory ?? {};
    const totalRequestedConnections = Object.values(connectionsMap).reduce(
      (sum, ids) => sum + ids.length,
      0
    );

    const showOwnerNameToMarket = data.showOwnerNameToMarket ?? false;
    const showProjectNameToMarket = data.showProjectNameToMarket ?? false;
    const showAddressToMarket = data.showAddressToMarket ?? false;
    const showDetailedStatsToMarket = data.showDetailedStatsToMarket ?? false;
    const marketDisclosureLevel =
      data.marketDisclosureLevel ??
      inferDisclosureLevelFromFlags({
        showOwnerNameToMarket,
        showProjectNameToMarket,
        showAddressToMarket,
        showDetailedStatsToMarket,
      });

    const currentUser = await getCurrentUser();
    const project = await prisma.project.create({
      data: {
        code,
        name: data.name,
        sponsorName: data.sponsorName,
        sponsorContact: data.sponsorContact,
        ownerUserId: currentUser?.id ?? null,
        developmentManagementMode: data.developmentManagementMode ?? "EXTERNAL_DM",
        developmentManagerName: data.developmentManagerName?.trim() || null,
        developmentManagerContact: data.developmentManagerContact?.trim() || null,
        developmentManagerEmail: data.developmentManagerEmail?.trim() || null,
        developmentPhase: data.developmentPhase ?? "PRE_DEVELOPMENT",
        marketDisclosureLevel,
        showOwnerNameToMarket,
        showProjectNameToMarket,
        showAddressToMarket,
        showDetailedStatsToMarket,
        infoRequestUnlockLevel: data.infoRequestUnlockLevel ?? "PROJECT_DETAILS",
        dealType: data.dealType,
        assetClass: data.assetClass,
        propertyCategory: data.propertyCategory,
        status: data.closingPhase === "POST_CLOSE" ? "CLOSED" : "SOURCING",
        closingPhase: data.closingPhase ?? "PRE_CLOSE",
        address: data.address,
        city: data.city,
        region: data.region,
        country: data.country,
        currency: data.currency,
        purchasePrice: data.purchasePrice,
        loanAmount: data.loanAmount,
        squareFeet: data.squareFeet,
        lotAreaSqFt: data.lotAreaSqFt ?? null,
        storeys: data.storeys ?? null,
        zoningCode: data.zoningCode ?? null,
        units: data.units ?? null,
        inPlaceNoi: data.inPlaceNoi ?? null,
        occupancyPct: data.occupancyPct ?? null,
        waltYears: data.waltYears ?? null,
        statsVerifiedFromDocs: Boolean(data.statsVerifiedFromDocs),
        capitalStackMode: data.capitalStackMode ?? "PROJECTED",
        seniorDebtAmount: data.seniorDebtAmount ?? (data.loanAmount > 0 ? data.loanAmount : null),
        seniorDebtRate: data.seniorDebtRate ?? null,
        mezzanineDebtAmount: data.mezzanineDebtAmount ?? null,
        preferredEquityAmount: data.preferredEquityAmount ?? null,
        sponsorEquityAmount: data.sponsorEquityAmount ?? null,
        projectedGrossIncome: data.projectedGrossIncome ?? null,
        vacancyRatePct: data.vacancyRatePct ?? null,
        projectedOperatingExpenses: data.projectedOperatingExpenses ?? null,
        projectedNoi: data.projectedNoi ?? null,
        exitCapRatePct: data.exitCapRatePct ?? null,
        landAcquisitionCost: data.landAcquisitionCost ?? null,
        hardCosts: data.hardCosts ?? null,
        softCosts: data.softCosts ?? null,
        financingCarryCosts: data.financingCarryCosts ?? null,
        contingencyAmount: data.contingencyAmount ?? null,
        targetCloseDate: closeDate,
        description: data.description,
        specialFlags: JSON.stringify(data.specialFlags),
        imageUrl: data.imageUrl || ASSET_FALLBACK_IMAGES[data.assetClass] || "/images/toronto-multifamily.jpg",
        requirements: {
          create: selectedRequirements.map((r) => {
            const due = new Date(closeDate);
            due.setDate(due.getDate() - (r.daysBeforeClose ?? 21));
            const connectedIds = connectionsMap[r.category] ?? [];
            return {
              category: r.category,
              title: r.title,
              priority: r.priority,
              status: connectedIds.length > 0 ? "RFP_SENT" : "OPEN",
              scopeSummary: r.scopeSummary,
              targetBudget: r.targetBudget ?? null,
              dueDate: due,
              invitations:
                connectedIds.length > 0
                  ? {
                      create: connectedIds.map((providerId) => ({
                        providerId,
                        status: "INVITED",
                        matchScore: 90,
                        message: `Connected from project intake for ${data.name} (${data.city}, ${data.region}).`,
                      })),
                    }
                  : undefined,
            };
          }),
        },
        milestones: {
          create: [
            {
              title: "Project Intake & Ancillary Service Blueprint Finalized",
              phase: "LEGAL_TITLE",
              ownerName: data.sponsorName,
              status: "COMPLETED",
              dueDate: new Date(),
              notes: `${selectedRequirements.length} service mandates generated for ${data.dealType.toLowerCase().replaceAll("_", " ")}.`,
            },
            {
              title: "Dispatch RFPs & Assemble Core Deal Team",
              phase: "FINANCING",
              ownerName: data.sponsorName,
              status: totalRequestedConnections > 0 ? "IN_PROGRESS" : "PENDING",
              dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
              notes:
                totalRequestedConnections > 0
                  ? `Initial connection requests sent to ${totalRequestedConnections} matched Canadian providers.`
                  : "Match and invite top-scoring lenders, legal counsel, valuation, and technical consultants.",
            },
            {
              title: "Target Closing & Funding Execution",
              phase: "CLOSING",
              ownerName: data.sponsorName,
              status: "PENDING",
              dueDate: closeDate,
              notes: "All closing conditions satisfied, COI bound, and funds wired.",
            },
          ],
        },
        notes: {
          create: {
            authorName: data.sponsorContact,
            authorRole: "SPONSOR",
            content:
              totalRequestedConnections > 0
                ? `Created deal room for ${data.name} with ${selectedRequirements.length} service lines and immediately sent connection / RFP requests to ${totalRequestedConnections} matched Canadian parties.`
                : `Created deal room for ${data.name} with ${selectedRequirements.length} ancillary service requirements ready for provider matching.`,
          },
        },
        documents: {
          create: generateDefaultProjectDocuments({
            dealType: data.dealType as DealType,
            projectName: data.name,
            sponsorName: data.sponsorName,
            sponsorContact: data.sponsorContact,
            purchasePrice: data.purchasePrice,
            squareFeet: data.squareFeet,
            city: data.city,
            region: data.region,
            zoningCode: data.zoningCode,
          }).map((doc) => ({
            ...doc,
            uploadedBy: data.sponsorContact,
          })),
        },
        ...(data.guarantorIds && data.guarantorIds.length > 0
          ? {
              projectGuarantors: {
                create: data.guarantorIds.map((gid) => ({
                  guarantorId: gid,
                  guaranteeType: "LIMITED_RECOURSE",
                  shareWithLenders: true,
                })),
              },
            }
          : {}),
      },
      include: {
        requirements: {
          include: { invitations: true },
        },
        milestones: true,
        documents: true,
        projectGuarantors: {
          include: { guarantor: true },
        },
      },
    });

    if (project.projectGuarantors.length > 0) {
      const totalNetWorth = project.projectGuarantors.reduce(
        (sum, l) => sum + (l.guarantor.netWorth || 0),
        0
      );
      const totalLiquidity = project.projectGuarantors.reduce(
        (sum, l) => sum + (l.guarantor.liquidAssets || 0),
        0
      );
      const names = project.projectGuarantors
        .map((l) => `${l.guarantor.fullName} (${l.guarantor.organizationName})`)
        .join("; ");
      const ownerDoc = project.documents.find((d) => d.docType === "OWNER_SPONSOR_INFO");
      if (ownerDoc) {
        await prisma.projectDocument.update({
          where: { id: ownerDoc.id },
          data: {
            status: "VERIFIED",
            summaryData: `Attached ${project.projectGuarantors.length} reusable Canadian guarantor profile${
              project.projectGuarantors.length === 1 ? "" : "s"
            }: ${names}. Combined Personal Net Worth: CA$${(totalNetWorth / 1_000_000).toFixed(
              1
            )}M · Combined Unencumbered Liquidity: CA$${(totalLiquidity / 1_000_000).toFixed(1)}M.`,
          },
        });
      }
    }

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects error:", error);
    return NextResponse.json({ error: "Failed to create project" }, { status: 500 });
  }
}
