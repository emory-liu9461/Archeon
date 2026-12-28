import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, isDevelopmentManagerProvider, isPropertyManagerProvider } from "@/lib/auth";
import { scoreProviderForRequirement } from "@/lib/matching";
import { SERVICE_CATEGORIES, parseJsonArray, type ServiceCategory } from "@/lib/constants";
import { canProviderViewDocument } from "@/lib/interparty-routing";
import { redactProjectForViewer, type ViewerAccessTier } from "@/lib/project-privacy";
import { buildProviderNextMilestoneSummary } from "@/lib/consultant-playbook";

const updateProviderSchema = z.object({
  tagline: z.string().min(5).optional(),
  description: z.string().min(10).optional(),
  contactName: z.string().min(2).optional(),
  contactTitle: z.string().min(2).optional(),
  contactEmail: z.string().email().optional(),
  regionsServed: z.array(z.string()).optional(),
  assetClasses: z.array(z.string()).optional(),
  dealTypes: z.array(z.string()).optional(),
  minDealSize: z.coerce.number().min(0).optional(),
  maxDealSize: z.coerce.number().positive().optional(),
  typicalTurnaroundDays: z.coerce.number().int().positive().optional(),
  typicalFeeRange: z.string().optional(),
  credentials: z.array(z.string()).optional(),
  availability: z.enum(["AVAILABLE", "LIMITED", "AT_CAPACITY"]).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const provider = await prisma.provider.findUnique({
      where: { id },
      include: {
        bids: {
          orderBy: { createdAt: "desc" },
          include: {
            requirement: {
              include: { project: true },
            },
          },
        },
        invitations: {
          orderBy: { createdAt: "desc" },
          include: {
            requirement: {
              include: {
                project: true,
                bids: { where: { providerId: id } },
              },
            },
          },
        },
        feeAgreement: true,
      },
    });

    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    // Include OPEN, RFP_SENT, SHORTLISTED, and AWARDED (if this provider is involved) so engaged providers can collaborate!
    const activeRequirements = await prisma.serviceRequirement.findMany({
      where: {
        OR: [
          { status: { in: ["OPEN", "RFP_SENT", "SHORTLISTED"] } },
          { bids: { some: { providerId: id } } },
          { invitations: { some: { providerId: id } } },
        ],
      },
      include: {
        project: {
          include: {
            documents: {
              orderBy: [{ status: "desc" }, { createdAt: "desc" }],
              include: {
                versions: {
                  orderBy: { versionNumber: "desc" },
                },
              },
            },
            milestones: {
              orderBy: { dueDate: "asc" },
            },
            interPartyRequests: {
              orderBy: { createdAt: "desc" },
            },
            accessRequests: {
              where: { providerId: id },
              orderBy: { createdAt: "desc" },
            },
            requirements: {
              include: {
                bids: { include: { provider: true } },
                invitations: { include: { provider: true } },
              },
            },
          },
        },
        invitations: { where: { providerId: id } },
        bids: { where: { providerId: id } },
      },
    });

    const providerCategories = new Set<string>([provider.category]);
    try {
      const sec = JSON.parse(provider.secondaryCategories);
      if (Array.isArray(sec)) sec.forEach((c) => providerCategories.add(String(c)));
    } catch {
      // ignore
    }
    const providerCatList = Array.from(providerCategories);

    const opportunities = activeRequirements
      .map((reqItem) => {
        const match = scoreProviderForRequirement(provider, reqItem.project, reqItem, {
          alreadyInvited: reqItem.invitations.length > 0,
          hasBid: reqItem.bids.length > 0,
        });
        if (!match) return null;

        const catsToCheck = Array.from(new Set([...providerCatList, reqItem.category]));

        // Determine this provider's staged disclosure tier on this project
        const isEngaged =
          reqItem.bids.some((b) => b.status === "AWARDED") ||
          reqItem.project.requirements.some((sibling) =>
            sibling.bids.some((b) => b.providerId === id && b.status === "AWARDED")
          );
        const isInvitedOnProject =
          reqItem.invitations.length > 0 ||
          reqItem.project.requirements.some((sibling) =>
            sibling.invitations.some((inv) => inv.providerId === id)
          );
        const providerAccessReq = reqItem.project.accessRequests[0] ?? null;

        let accessTier: ViewerAccessTier = "MARKET";
        if (isEngaged) {
          accessTier = "ENGAGED";
        } else if (providerAccessReq?.status === "APPROVED" || isInvitedOnProject) {
          accessTier = "INFO_APPROVED";
        }

        const redactedProject = redactProjectForViewer(reqItem.project, {
          accessTier,
          requestStatus:
            (providerAccessReq?.status as "PENDING" | "APPROVED" | "DECLINED") ?? "NONE",
          grantedLevel:
            providerAccessReq?.status === "APPROVED"
              ? (providerAccessReq.grantedLevel as "INFO_APPROVED" | "FULL_DATA")
              : null,
        });

        // Enforce Owner file viewing & sharing permissions strictly
        const rolePermittedDocs = reqItem.project.documents.filter((doc) =>
          canProviderViewDocument(doc, catsToCheck, reqItem.project.defaultFileAccess)
        );
        // Gate Data Room files until info request is approved, provider is invited/engaged, or owner enabled full public stats
        const canSeeDocs =
          accessTier === "ENGAGED" ||
          accessTier === "INFO_APPROVED" ||
          redactedProject.privacyMeta.visibleFields.detailedStats;
        const relevantDocuments = canSeeDocs ? rolePermittedDocs : [];
        const lockedDocumentCount = canSeeDocs ? 0 : rolePermittedDocs.length;

        // Build related parties list respecting Owner's partyVisibilityMode
        const isConnected = reqItem.project.partyVisibilityMode === "CONNECTED";
        const isPmMediated = reqItem.project.partyVisibilityMode === "PM_MEDIATED";

        const partyMap = new Map<
          string,
          {
            providerId: string | null;
            firmName: string;
            category: string;
            categoryLabel: string;
            contactName: string | null;
            contactEmail: string | null;
            relationshipStatus: string;
            masked: boolean;
          }
        >();

        if (isConnected) {
          for (const siblingReq of reqItem.project.requirements) {
            const catLabel =
              SERVICE_CATEGORIES[siblingReq.category as ServiceCategory]?.shortLabel ??
              siblingReq.category;

            for (const b of siblingReq.bids) {
              if (b.providerId === id) continue;
              const existing = partyMap.get(b.providerId);
              if (!existing || b.status === "AWARDED") {
                partyMap.set(b.providerId, {
                  providerId: b.provider.id,
                  firmName: b.provider.name,
                  category: siblingReq.category,
                  categoryLabel: catLabel,
                  contactName: b.provider.contactName,
                  contactEmail: b.provider.contactEmail,
                  relationshipStatus: b.status,
                  masked: false,
                });
              }
            }

            for (const inv of siblingReq.invitations) {
              if (inv.providerId === id || partyMap.has(inv.providerId)) continue;
              partyMap.set(inv.providerId, {
                providerId: inv.provider.id,
                firmName: inv.provider.name,
                category: siblingReq.category,
                categoryLabel: catLabel,
                contactName: inv.provider.contactName,
                contactEmail: inv.provider.contactEmail,
                relationshipStatus: "INVITED",
                masked: false,
              });
            }
          }
        } else if (isPmMediated && reqItem.project.propertyManagerName) {
          partyMap.set("PM", {
            providerId: null,
            firmName: reqItem.project.propertyManagerName,
            category: "PROPERTY_MANAGER",
            categoryLabel: "Property Manager",
            contactName: reqItem.project.propertyManagerContact,
            contactEmail: reqItem.project.propertyManagerEmail,
            relationshipStatus: "ASSIGNED_PM",
            masked: false,
          });
        }

        // Filter inter-party requests relevant to this provider (sent by them, addressed to them/their discipline, or auto-routed to their discipline)
        const interPartyItems = reqItem.project.interPartyRequests.filter((item) => {
          const autoCats = parseJsonArray(item.autoRoutedCategories);
          const sentByMe =
            item.fromProviderId === id ||
            (item.fromCategory && catsToCheck.includes(item.fromCategory));
          const sentToMe =
            item.toProviderId === id ||
            (item.toCategory && catsToCheck.includes(item.toCategory)) ||
            autoCats.some((c) => catsToCheck.includes(c));
          return Boolean(sentByMe || sentToMe);
        });

        // Compute two-sided Next Milestone deliverables & uploads for this provider's role
        const catPhase = SERVICE_CATEGORIES[reqItem.category as ServiceCategory]?.phase;
        const linkedNextMs =
          reqItem.project.milestones.find(
            (m) =>
              m.status !== "COMPLETED" &&
              (m.requirementId === reqItem.id || (catPhase && m.phase === catPhase))
          ) ??
          reqItem.project.milestones.find((m) => m.status !== "COMPLETED") ??
          null;

        const nextMilestoneSummary = buildProviderNextMilestoneSummary({
          category: reqItem.category as ServiceCategory,
          dealType: reqItem.project.dealType,
          projectStatus: reqItem.project.status,
          isEngaged,
          providerRequestedChecklist: reqItem.providerRequestedChecklist,
          documents: canSeeDocs ? relevantDocuments : [],
          defaultFileAccess: reqItem.project.defaultFileAccess,
          nextMilestone: linkedNextMs
            ? {
                title: linkedNextMs.title,
                dueDate: linkedNextMs.dueDate.toISOString(),
                status: linkedNextMs.status,
              }
            : null,
        });

        return {
          requirement: {
            id: reqItem.id,
            category: reqItem.category,
            title: reqItem.title,
            priority: reqItem.priority,
            status: reqItem.status,
            scopeSummary: reqItem.scopeSummary,
            targetBudget: reqItem.targetBudget,
            dueDate: reqItem.dueDate,
          },
          project: {
            id: redactedProject.id,
            code: redactedProject.code,
            name: redactedProject.name,
            sponsorName: redactedProject.sponsorName,
            sponsorContact: redactedProject.sponsorContact,
            address: redactedProject.address,
            propertyManagerName:
              accessTier === "MARKET" && !redactedProject.privacyMeta.visibleFields.ownerName
                ? null
                : reqItem.project.propertyManagerName,
            propertyManagerContact:
              accessTier === "MARKET" && !redactedProject.privacyMeta.visibleFields.ownerName
                ? null
                : reqItem.project.propertyManagerContact,
            partyVisibilityMode: reqItem.project.partyVisibilityMode,
            allowInterPartyContact: reqItem.project.allowInterPartyContact,
            allowCrossProviderRequests: reqItem.project.allowCrossProviderRequests,
            autoRouteDeliverables: reqItem.project.autoRouteDeliverables,
            defaultFileAccess: reqItem.project.defaultFileAccess,
            city: redactedProject.city,
            region: redactedProject.region,
            country: reqItem.project.country,
            currency: reqItem.project.currency,
            dealType: redactedProject.dealType,
            assetClass: redactedProject.assetClass,
            propertyCategory: reqItem.project.propertyCategory,
            purchasePrice: redactedProject.purchasePrice,
            loanAmount: redactedProject.loanAmount,
            squareFeet: redactedProject.squareFeet,
            lotAreaSqFt: redactedProject.lotAreaSqFt,
            storeys: redactedProject.storeys,
            units: redactedProject.units,
            zoningCode: redactedProject.zoningCode,
            inPlaceNoi: redactedProject.inPlaceNoi,
            occupancyPct: redactedProject.occupancyPct,
            waltYears: redactedProject.waltYears,
            statsVerifiedFromDocs: reqItem.project.statsVerifiedFromDocs,
            targetCloseDate: reqItem.project.targetCloseDate,
            privacyMeta: redactedProject.privacyMeta,
          },
          relevantDocuments,
          lockedDocumentCount,
          relatedParties:
            accessTier === "ENGAGED" || accessTier === "INFO_APPROVED"
              ? Array.from(partyMap.values())
              : [],
          interPartyRequests:
            accessTier === "ENGAGED" || accessTier === "INFO_APPROVED"
              ? interPartyItems
              : [],
          invitation: reqItem.invitations[0] ?? null,
          existingBid: reqItem.bids[0] ?? null,
          matchScore: match.score,
          matchTier: match.tier,
          matchReasons: match.reasons,
          matchCaveats: match.caveats,
          nextMilestoneSummary,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => {
        if (a.existingBid?.status === "AWARDED" && b.existingBid?.status !== "AWARDED") return -1;
        if (b.existingBid?.status === "AWARDED" && a.existingBid?.status !== "AWARDED") return 1;
        if (a.invitation && !b.invitation) return -1;
        if (!a.invitation && b.invitation) return 1;
        return b.matchScore - a.matchScore;
      });

    const matchingProjectTypes = getMatchingProjectTypesForCategory(provider.category);

    // If this provider is a Property Manager AND the signed-in user is registered as a Property Manager Service Provider,
    // load the Property Manager operations workspace directly inside the unified Service Provider Portal.
    const currentUser = await getCurrentUser();
    const isAuthorizedPmSession =
      provider.category === "PROPERTY_MANAGER" && isPropertyManagerProvider(currentUser);

    let managedProperties: unknown[] = [];
    if (isAuthorizedPmSession) {
      const allProjects = await prisma.project.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          requirements: {
            orderBy: { createdAt: "asc" },
            include: {
              invitations: { include: { provider: true }, orderBy: { createdAt: "desc" } },
              bids: { include: { provider: true }, orderBy: { createdAt: "desc" } },
            },
          },
          documents: {
            where: { accessScope: { not: "OWNER_ONLY" } },
            orderBy: [{ status: "asc" }, { createdAt: "desc" }],
          },
          portfolioRecords: { orderBy: { createdAt: "desc" } },
          interPartyRequests: { orderBy: { createdAt: "desc" } },
        },
      });

      managedProperties = allProjects.map((proj) => {
        const pMap = new Map<
          string,
          {
            providerId: string;
            firmName: string;
            category: string;
            categoryLabel: string;
            contactName: string;
            contactTitle: string;
            contactEmail: string;
            relationshipStatus: string;
          }
        >();

        for (const req of proj.requirements) {
          const catLabel =
            SERVICE_CATEGORIES[req.category as ServiceCategory]?.shortLabel ?? req.category;
          for (const bid of req.bids) {
            const st =
              bid.status === "AWARDED"
                ? "AWARDED"
                : bid.status === "SHORTLISTED"
                  ? "SHORTLISTED"
                  : "BID_SUBMITTED";
            const ex = pMap.get(bid.providerId);
            if (!ex || st === "AWARDED") {
              pMap.set(bid.providerId, {
                providerId: bid.provider.id,
                firmName: bid.provider.name,
                category: req.category,
                categoryLabel: catLabel,
                contactName: bid.provider.contactName,
                contactTitle: bid.provider.contactTitle,
                contactEmail: bid.provider.contactEmail,
                relationshipStatus: st,
              });
            }
          }
          for (const inv of req.invitations) {
            if (!pMap.has(inv.providerId)) {
              pMap.set(inv.providerId, {
                providerId: inv.provider.id,
                firmName: inv.provider.name,
                category: req.category,
                categoryLabel: catLabel,
                contactName: inv.provider.contactName,
                contactTitle: inv.provider.contactTitle,
                contactEmail: inv.provider.contactEmail,
                relationshipStatus: "INVITED",
              });
            }
          }
        }

        return {
          ...proj,
          relatedParties: Array.from(pMap.values()),
        };
      });
    }

    // If this provider is a Development Manager (PROJECT_MANAGER) AND the signed-in user is registered
    // under PROJECT_MANAGER, load the Development Manager workflow across development/rehab projects.
    const isAuthorizedDmSession =
      provider.category === "PROJECT_MANAGER" && isDevelopmentManagerProvider(currentUser);

    let developmentProjects: unknown[] = [];
    if (isAuthorizedDmSession) {
      const devProjects = await prisma.project.findMany({
        where: {
          OR: [
            { dealType: { in: ["GROUND_UP_DEVELOPMENT", "VALUE_ADD_REHAB"] } },
            { propertyCategory: { in: ["LAND_FOR_DEVELOPMENT", "VALUE_ADD_CONVERSION"] } },
            { developmentManagerName: { not: null } },
          ],
        },
        orderBy: { createdAt: "desc" },
        include: {
          requirements: {
            orderBy: { createdAt: "asc" },
            include: {
              invitations: { include: { provider: true }, orderBy: { createdAt: "desc" } },
              bids: { include: { provider: true }, orderBy: { createdAt: "desc" } },
            },
          },
          documents: {
            where: { accessScope: { not: "OWNER_ONLY" } },
            orderBy: [{ status: "asc" }, { createdAt: "desc" }],
          },
          developmentWorkItems: {
            orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
          },
          phaseGateSignOffs: { orderBy: { signedAt: "desc" } },
          constructionDraws: { orderBy: { drawNumber: "desc" } },
          changeOrders: { orderBy: { createdAt: "desc" } },
          rfiSubmittals: { orderBy: [{ status: "asc" }, { dueDate: "asc" }] },
          interPartyRequests: { orderBy: { createdAt: "desc" } },
          milestones: { orderBy: { dueDate: "asc" } },
        },
      });

      developmentProjects = devProjects.map((proj) => {
        const pMap = new Map<
          string,
          {
            providerId: string;
            firmName: string;
            category: string;
            categoryLabel: string;
            contactName: string;
            contactTitle: string;
            contactEmail: string;
            relationshipStatus: string;
          }
        >();

        for (const req of proj.requirements) {
          const catLabel =
            SERVICE_CATEGORIES[req.category as ServiceCategory]?.shortLabel ?? req.category;
          for (const bid of req.bids) {
            const st =
              bid.status === "AWARDED"
                ? "AWARDED"
                : bid.status === "SHORTLISTED"
                  ? "SHORTLISTED"
                  : "BID_SUBMITTED";
            const ex = pMap.get(bid.providerId);
            if (!ex || st === "AWARDED") {
              pMap.set(bid.providerId, {
                providerId: bid.provider.id,
                firmName: bid.provider.name,
                category: req.category,
                categoryLabel: catLabel,
                contactName: bid.provider.contactName,
                contactTitle: bid.provider.contactTitle,
                contactEmail: bid.provider.contactEmail,
                relationshipStatus: st,
              });
            }
          }
          for (const inv of req.invitations) {
            if (!pMap.has(inv.providerId)) {
              pMap.set(inv.providerId, {
                providerId: inv.provider.id,
                firmName: inv.provider.name,
                category: req.category,
                categoryLabel: catLabel,
                contactName: inv.provider.contactName,
                contactTitle: inv.provider.contactTitle,
                contactEmail: inv.provider.contactEmail,
                relationshipStatus: "INVITED",
              });
            }
          }
        }

        return {
          ...proj,
          relatedParties: Array.from(pMap.values()),
        };
      });
    }

    return NextResponse.json({
      provider,
      opportunities,
      matchingProjectTypes,
      isAuthorizedPmSession,
      managedProperties,
      isAuthorizedDmSession,
      developmentProjects,
    });
  } catch (error) {
    console.error("GET /api/providers/[id] error:", error);
    return NextResponse.json({ error: "Failed to load provider portal" }, { status: 500 });
  }
}

function getMatchingProjectTypesForCategory(
  category: string
): { propertyCategory: string; label: string; whyNeeded: string; urgency: string }[] {
  switch (category) {
    case "ARCHITECT":
      return [
        {
          propertyCategory: "LAND_FOR_DEVELOPMENT",
          label: "Residential & Mixed-Use Development Land",
          whyNeeded: "Concept massing, FSR/GFA yield studies, DP/SPA permit packages, and energy code design.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "VALUE_ADD_CONVERSION",
          label: "Value-Add & Heritage Adaptive Reuse",
          whyNeeded: "Lobby/amenity repositioning, heritage facade approvals, and interior conversion permits.",
          urgency: "High Demand",
        },
        {
          propertyCategory: "INDUSTRIAL",
          label: "Industrial & Logistics Ground-Up",
          whyNeeded: "Site coverage optimization, dock layout, clear-height structural coordination.",
          urgency: "Selective",
        },
      ];
    case "PLANNER":
      return [
        {
          propertyCategory: "LAND_FOR_DEVELOPMENT",
          label: "Residential & Mixed-Use Development Land",
          whyNeeded: "Official Plan / Zoning By-Law Amendments (OPA/ZBA), Broadway/TOC density bonuses, and SPA.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "VALUE_ADD_CONVERSION",
          label: "Adaptive Reuse & Rezoning Conversions",
          whyNeeded: "Use conversions, heritage district approvals, minor variances, and OLT/municipal negotiation.",
          urgency: "High Demand",
        },
        {
          propertyCategory: "EXISTING_COMMERCIAL",
          label: "Existing Commercial with Infill Density",
          whyNeeded: "Zoning diligence and excess-density feasibility prior to APS waiver.",
          urgency: "Advisory",
        },
      ];
    case "COST_CONSULTANT":
      return [
        {
          propertyCategory: "LAND_FOR_DEVELOPMENT",
          label: "Ground-Up Residential & Mixed-Use Builds",
          whyNeeded: "CIQS Class B/A hard-cost validation, CCDC contract audits, and monthly lender draw certifications.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "VALUE_ADD_CONVERSION",
          label: "Value-Add / Major CapEx Repositionings",
          whyNeeded: "CapEx budget verification for bridge lender future-funding holdback draws.",
          urgency: "High Demand",
        },
      ];
    case "ENGINEERING_PCA":
      return [
        {
          propertyCategory: "MULTIFAMILY_EXISTING",
          label: "Purpose-Built Multifamily Acquisitions",
          whyNeeded: "ASTM E2018 PCA, building envelope review, and CMHC MLI Select energy efficiency modelling.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "INDUSTRIAL",
          label: "Industrial & Logistics Acquisitions",
          whyNeeded: "Roof warranty, ESFR sprinkler, concrete slab load, and 10-year capital reserve audit.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "VALUE_ADD_CONVERSION",
          label: "Value-Add & Heritage Loft Repositioning",
          whyNeeded: "Structural load certifications, MEP electrification audits, and CapEx scope validation.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "EXISTING_COMMERCIAL",
          label: "Existing Office, Retail & Mixed-Use",
          whyNeeded: "Lender-required physical condition assessment and immediate repair schedule.",
          urgency: "Core Requirement",
        },
      ];
    case "LENDER":
      return [
        {
          propertyCategory: "MULTIFAMILY_EXISTING",
          label: "Purpose-Built Multifamily (CMHC / LifeCo)",
          whyNeeded: "CMHC MLI Select 40–50 yr insured debt, LifeCo fixed mortgages, and bridge-to-CMHC execution.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "INDUSTRIAL",
          label: "Industrial & Logistics Facilities",
          whyNeeded: "Senior 65% LTV acquisition and permanent refinance facilities on NNN leases.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "LAND_FOR_DEVELOPMENT",
          label: "Residential & Mixed-Use Development Land",
          whyNeeded: "70% LTC construction facilities with interest reserves and CMHC takeout bridges.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "VALUE_ADD_CONVERSION",
          label: "Value-Add / Adaptive Reuse",
          whyNeeded: "Transitional bridge financing with future-funding CapEx / TI holdbacks.",
          urgency: "Core Requirement",
        },
      ];
    case "INSURANCE":
      return [
        {
          propertyCategory: "LAND_FOR_DEVELOPMENT",
          label: "Residential & Mixed-Use Development Land",
          whyNeeded: "Course-of-Construction (Builder's Risk), wrap-up liability, and construction lender COI.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "MULTIFAMILY_EXISTING",
          label: "Multifamily & Commercial Acquisitions",
          whyNeeded: "Replacement-cost property, loss of rental income, and CMHC/Big-6 compliant COI.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "INDUSTRIAL",
          label: "Industrial & Logistics Acquisitions",
          whyNeeded: "Master property schedules, environmental impairment liability, and tenant COI audits.",
          urgency: "Core Requirement",
        },
      ];
    default:
      return [
        {
          propertyCategory: "MULTIFAMILY_EXISTING",
          label: "Purpose-Built Multifamily Acquisitions & Refis",
          whyNeeded: "Mandatory third-party closing, valuation, environmental, or legal diligence.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "INDUSTRIAL",
          label: "Industrial & Logistics Transactions",
          whyNeeded: "Essential diligence & closing execution prior to conditional APS waiver.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "LAND_FOR_DEVELOPMENT",
          label: "Residential & Commercial Development Land",
          whyNeeded: "Land assembly, As-Complete underwriting, CSA environmental, or CCDC structuring.",
          urgency: "Core Requirement",
        },
        {
          propertyCategory: "VALUE_ADD_CONVERSION",
          label: "Value-Add & Heritage Repositionings",
          whyNeeded: "Dual As-Is / As-Stabilized diligence, DSS/ESA clearance, and bridge closing.",
          urgency: "Core Requirement",
        },
      ];
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const json = await req.json();
    const parsed = updateProviderSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const provider = await prisma.provider.update({
      where: { id },
      data: {
        ...(d.tagline !== undefined ? { tagline: d.tagline } : {}),
        ...(d.description !== undefined ? { description: d.description } : {}),
        ...(d.contactName !== undefined ? { contactName: d.contactName } : {}),
        ...(d.contactTitle !== undefined ? { contactTitle: d.contactTitle } : {}),
        ...(d.contactEmail !== undefined ? { contactEmail: d.contactEmail } : {}),
        ...(d.regionsServed !== undefined ? { regionsServed: JSON.stringify(d.regionsServed) } : {}),
        ...(d.assetClasses !== undefined ? { assetClasses: JSON.stringify(d.assetClasses) } : {}),
        ...(d.dealTypes !== undefined ? { dealTypes: JSON.stringify(d.dealTypes) } : {}),
        ...(d.minDealSize !== undefined ? { minDealSize: d.minDealSize } : {}),
        ...(d.maxDealSize !== undefined ? { maxDealSize: d.maxDealSize } : {}),
        ...(d.typicalTurnaroundDays !== undefined ? { typicalTurnaroundDays: d.typicalTurnaroundDays } : {}),
        ...(d.typicalFeeRange !== undefined ? { typicalFeeRange: d.typicalFeeRange } : {}),
        ...(d.credentials !== undefined ? { credentials: JSON.stringify(d.credentials) } : {}),
        ...(d.availability !== undefined ? { availability: d.availability } : {}),
      },
    });

    return NextResponse.json({ provider });
  } catch (error) {
    console.error("PATCH /api/providers/[id] error:", error);
    return NextResponse.json({ error: "Failed to update provider profile" }, { status: 500 });
  }
}
