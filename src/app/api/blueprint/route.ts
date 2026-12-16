import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateServiceBlueprint } from "@/lib/service-blueprint";
import { scoreProviderForRequirement } from "@/lib/matching";
import { SERVICE_CATEGORIES, type AssetClass, type DealType, type ServiceCategory } from "@/lib/constants";
import type { Project, ServiceRequirement } from "@prisma/client";

const blueprintSchema = z.object({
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
  region: z.string().default("ON"),
  purchasePrice: z.coerce.number().positive().default(25_000_000),
  loanAmount: z.coerce.number().min(0).default(16_250_000),
  squareFeet: z.coerce.number().int().positive().default(85_000),
  targetCloseDate: z.string().optional(),
  specialFlags: z.array(z.string()).default([]),
});

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = blueprintSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid blueprint parameters" }, { status: 400 });
    }

    const d = parsed.data;
    const blueprint = generateServiceBlueprint({
      dealType: d.dealType as DealType,
      assetClass: d.assetClass as AssetClass,
      region: d.region,
      purchasePrice: d.purchasePrice,
      loanAmount: d.loanAmount,
      specialFlags: d.specialFlags,
    });

    const allProviders = await prisma.provider.findMany({
      orderBy: [{ rating: "desc" }, { completedDeals: "desc" }],
    });

    const closeDate = d.targetCloseDate
      ? new Date(d.targetCloseDate)
      : new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);

    // Virtual project stub to run the exact same production matching engine live
    const virtualProject = {
      id: "preview",
      code: "PREVIEW",
      name: "Preview",
      sponsorName: "Sponsor",
      sponsorContact: "Lead",
      dealType: d.dealType,
      assetClass: d.assetClass,
      propertyCategory: "EXISTING_COMMERCIAL",
      status: "INTAKE",
      address: "",
      city: "",
      region: d.region,
      country: "CA",
      currency: "CAD",
      purchasePrice: d.purchasePrice,
      loanAmount: d.loanAmount,
      squareFeet: d.squareFeet,
      lotAreaSqFt: null,
      storeys: null,
      zoningCode: null,
      units: null,
      targetCloseDate: closeDate,
      description: "",
      specialFlags: JSON.stringify(d.specialFlags),
      imageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as Project;

    const enriched = blueprint.map((item) => {
      const virtualReq = {
        id: `preview-${item.category}`,
        projectId: "preview",
        category: item.category,
        title: item.title,
        priority: item.priority,
        status: "OPEN",
        scopeSummary: item.scopeSummary,
        targetBudget: item.targetBudget,
        dueDate: closeDate,
        awardedBidId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as ServiceRequirement;

      const matches = allProviders
        .map((provider) => scoreProviderForRequirement(provider, virtualProject, virtualReq))
        .filter((m): m is NonNullable<typeof m> => m !== null && m.score >= 55)
        .sort((a, b) => b.score - a.score);

      const categoryMeta = SERVICE_CATEGORIES[item.category as ServiceCategory];

      return {
        ...item,
        pluralLabel: getPluralDisciplineLabel(item.category),
        shortLabel: categoryMeta?.shortLabel ?? item.category,
        matchedCount: matches.length,
        strongMatchCount: matches.filter((m) => m.score >= 80).length,
        topMatches: matches.slice(0, 6).map((m) => ({
          id: m.provider.id,
          name: m.provider.name,
          hqCity: m.provider.hqCity,
          hqRegion: m.provider.hqRegion,
          contactName: m.provider.contactName,
          tagline: m.provider.tagline,
          typicalFeeRange: m.provider.typicalFeeRange,
          typicalTurnaroundDays: m.provider.typicalTurnaroundDays,
          rating: m.provider.rating,
          completedDeals: m.provider.completedDeals,
          availability: m.provider.availability,
          score: m.score,
          reasons: m.reasons,
        })),
      };
    });

    return NextResponse.json({ blueprint: enriched });
  } catch (error) {
    console.error("POST /api/blueprint error:", error);
    return NextResponse.json({ error: "Failed to generate blueprint" }, { status: 500 });
  }
}

function getPluralDisciplineLabel(category: string): string {
  switch (category) {
    case "LENDER":
      return "Lenders";
    case "LEGAL_COUNSEL":
      return "Real Estate Law Firms";
    case "APPRAISER":
      return "Appraisers";
    case "ENVIRONMENTAL":
      return "Environmental Consultants";
    case "ENGINEERING_PCA":
      return "PCA & Building Engineers";
    case "PLANNER":
      return "Land Use Planners";
    case "TITLE_ESCROW":
      return "Title Insurers";
    case "SURVEYOR":
      return "Land Surveyors";
    case "INSURANCE":
      return "Insurance Brokers";
    case "ARCHITECT":
      return "Architects";
    case "COST_CONSULTANT":
      return "Quantity Surveyors";
    case "TAX_ADVISOR":
      return "CRE Tax Advisors";
    default:
      return "Specialists";
  }
}
