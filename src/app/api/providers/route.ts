import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { parseJsonArray } from "@/lib/constants";

const createProviderSchema = z.object({
  name: z.string().min(2),
  category: z.string().min(2),
  secondaryCategories: z.array(z.string()).default([]),
  tagline: z.string().min(5),
  description: z.string().min(10),
  contactName: z.string().min(2),
  contactTitle: z.string().min(2),
  contactEmail: z.string().email(),
  hqCity: z.string().min(2),
  hqRegion: z.string().min(2),
  regionsServed: z.array(z.string()).min(1),
  assetClasses: z.array(z.string()).min(1),
  dealTypes: z.array(z.string()).min(1),
  minDealSize: z.coerce.number().min(0),
  maxDealSize: z.coerce.number().positive(),
  typicalTurnaroundDays: z.coerce.number().int().positive(),
  typicalFeeRange: z.string().min(2),
  credentials: z.array(z.string()).default([]),
  availability: z.enum(["AVAILABLE", "LIMITED", "AT_CAPACITY"]).default("AVAILABLE"),
  yearsInBusiness: z.coerce.number().int().min(1).default(5),
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");
    const region = searchParams.get("region");
    const assetClass = searchParams.get("assetClass");
    const query = searchParams.get("q")?.toLowerCase().trim();

    let providers = await prisma.provider.findMany({
      orderBy: [{ rating: "desc" }, { completedDeals: "desc" }],
      include: {
        _count: { select: { bids: true, invitations: true } },
      },
    });

    if (category && category !== "ALL") {
      providers = providers.filter(
        (p) =>
          p.category === category ||
          parseJsonArray(p.secondaryCategories).includes(category)
      );
    }

    if (region && region !== "ALL") {
      providers = providers.filter((p) => {
        const regions = parseJsonArray(p.regionsServed);
        return regions.includes(region) || regions.includes("ALL_CA");
      });
    }

    if (assetClass && assetClass !== "ALL") {
      providers = providers.filter((p) =>
        parseJsonArray(p.assetClasses).includes(assetClass)
      );
    }

    if (query) {
      providers = providers.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.tagline.toLowerCase().includes(query) ||
          p.hqCity.toLowerCase().includes(query) ||
          p.credentials.toLowerCase().includes(query)
      );
    }

    return NextResponse.json({ providers });
  } catch (error) {
    console.error("GET /api/providers error:", error);
    return NextResponse.json({ error: "Failed to fetch providers" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = createProviderSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const baseSlug = d.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const slug = `${baseSlug}-${Math.floor(100 + Math.random() * 900)}`;

    const provider = await prisma.provider.create({
      data: {
        slug,
        name: d.name,
        category: d.category,
        secondaryCategories: JSON.stringify(d.secondaryCategories),
        tagline: d.tagline,
        description: d.description,
        contactName: d.contactName,
        contactTitle: d.contactTitle,
        contactEmail: d.contactEmail,
        hqCity: d.hqCity,
        hqRegion: d.hqRegion,
        country: "CA",
        regionsServed: JSON.stringify(d.regionsServed),
        assetClasses: JSON.stringify(d.assetClasses),
        dealTypes: JSON.stringify(d.dealTypes),
        minDealSize: d.minDealSize,
        maxDealSize: d.maxDealSize,
        typicalTurnaroundDays: d.typicalTurnaroundDays,
        typicalFeeRange: d.typicalFeeRange,
        credentials: JSON.stringify(d.credentials),
        availability: d.availability,
        yearsInBusiness: d.yearsInBusiness,
        verified: true,
        rating: 4.8,
        completedDeals: 12,
      },
    });

    return NextResponse.json({ provider }, { status: 201 });
  } catch (error) {
    console.error("POST /api/providers error:", error);
    return NextResponse.json({ error: "Failed to register provider" }, { status: 500 });
  }
}
