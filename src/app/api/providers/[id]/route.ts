import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { scoreProviderForRequirement } from "@/lib/matching";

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
      },
    });

    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    // Find open / RFP_SENT / SHORTLISTED requirements across projects that match this provider
    const activeRequirements = await prisma.serviceRequirement.findMany({
      where: {
        status: { in: ["OPEN", "RFP_SENT", "SHORTLISTED"] },
      },
      include: {
        project: {
          include: {
            documents: {
              where: { shareWithInvited: true },
              orderBy: [{ status: "desc" }, { createdAt: "desc" }],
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

    const opportunities = activeRequirements
      .map((reqItem) => {
        const match = scoreProviderForRequirement(provider, reqItem.project, reqItem, {
          alreadyInvited: reqItem.invitations.length > 0,
          hasBid: reqItem.bids.length > 0,
        });
        if (!match) return null;

        // Filter project owner's information vault down to documents relevant to THIS provider's discipline
        const relevantDocuments = reqItem.project.documents.filter((doc) => {
          try {
            const cats = JSON.parse(doc.relevantCategories);
            if (!Array.isArray(cats)) return false;
            return cats.some(
              (c) => String(c) === reqItem.category || providerCategories.has(String(c))
            );
          } catch {
            return false;
          }
        });

        return {
          requirement: reqItem,
          project: reqItem.project,
          relevantDocuments,
          invitation: reqItem.invitations[0] ?? null,
          existingBid: reqItem.bids[0] ?? null,
          matchScore: match.score,
          matchTier: match.tier,
          matchReasons: match.reasons,
          matchCaveats: match.caveats,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => {
        // Invited items first, then highest score
        if (a.invitation && !b.invitation) return -1;
        if (!a.invitation && b.invitation) return 1;
        return b.matchScore - a.matchScore;
      });

    const matchingProjectTypes = getMatchingProjectTypesForCategory(provider.category);

    return NextResponse.json({ provider, opportunities, matchingProjectTypes });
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
