import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { DEAL_TYPES } from "@/lib/constants";

const baseSignupSchema = z.object({
  email: z.string().email("Please enter a valid work email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  name: z.string().min(2, "Please enter your full name."),
  title: z.string().optional(),
  role: z.enum(["PROJECT_OWNER", "PROPERTY_MANAGER", "SERVICE_PROVIDER"]),
  organizationName: z.string().min(2, "Please enter your company or firm name."),
  province: z.string().min(2).default("ON"),

  // Optional Service Provider onboarding fields
  providerProfile: z
    .object({
      category: z.string().min(2),
      secondaryCategories: z.array(z.string()).default([]),
      tagline: z.string().min(5),
      description: z.string().min(10),
      hqCity: z.string().min(2),
      regionsServed: z.array(z.string()).min(1),
      assetClasses: z.array(z.string()).min(1),
      dealTypes: z.array(z.string()).optional(),
      minDealSize: z.coerce.number().min(0).default(2_000_000),
      maxDealSize: z.coerce.number().positive().default(100_000_000),
      typicalTurnaroundDays: z.coerce.number().int().positive().default(14),
      typicalFeeRange: z.string().min(2).default("Custom Canadian quote"),
      credentials: z.array(z.string()).default([]),
      availability: z.enum(["AVAILABLE", "LIMITED", "AT_CAPACITY"]).default("AVAILABLE"),
    })
    .optional(),
});

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = baseSignupSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid sign-up details.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const normalizedEmail = d.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please log in instead." },
        { status: 409 }
      );
    }

    if (d.role === "SERVICE_PROVIDER" && !d.providerProfile) {
      return NextResponse.json(
        { error: "Please complete your Canadian service provider firm details." },
        { status: 400 }
      );
    }

    const passwordHash = hashPassword(d.password);

    const createdUser = await prisma.$transaction(async (tx) => {
      let providerId: string | null = null;
      let providerName: string | null = null;
      let providerCategory: string | null = null;

      if (d.role === "SERVICE_PROVIDER" && d.providerProfile) {
        const prof = d.providerProfile;
        const baseSlug = d.organizationName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
        const slug = `${baseSlug || "firm"}-${Math.floor(1000 + Math.random() * 9000)}`;

        const provider = await tx.provider.create({
          data: {
            slug,
            name: d.organizationName.trim(),
            category: prof.category,
            secondaryCategories: JSON.stringify(prof.secondaryCategories),
            tagline: prof.tagline.trim(),
            description: prof.description.trim(),
            contactName: d.name.trim(),
            contactTitle: d.title?.trim() || "Managing Principal",
            contactEmail: normalizedEmail,
            hqCity: prof.hqCity.trim(),
            hqRegion: d.province,
            country: "CA",
            regionsServed: JSON.stringify(prof.regionsServed),
            assetClasses: JSON.stringify(prof.assetClasses),
            dealTypes: JSON.stringify(
              prof.dealTypes && prof.dealTypes.length > 0
                ? prof.dealTypes
                : DEAL_TYPES.map((dt) => dt.value)
            ),
            minDealSize: prof.minDealSize,
            maxDealSize: prof.maxDealSize,
            typicalTurnaroundDays: prof.typicalTurnaroundDays,
            typicalFeeRange: prof.typicalFeeRange.trim(),
            credentials: JSON.stringify(prof.credentials),
            availability: prof.availability,
            verified: true,
            rating: 4.9,
            completedDeals: 15,
            yearsInBusiness: 8,
          },
        });
        providerId = provider.id;
        providerName = provider.name;
        providerCategory = provider.category;
      }

      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          name: d.name.trim(),
          title: d.title?.trim() || null,
          role: d.role,
          organizationName: d.organizationName.trim(),
          province: d.province,
          providerId,
        },
      });

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        title: user.title,
        role: user.role,
        organizationName: user.organizationName,
        province: user.province,
        providerId: user.providerId,
        providerName,
        providerCategory,
      };
    });

    await setSessionCookie(createdUser.id);

    return NextResponse.json({ user: createdUser }, { status: 201 });
  } catch (error) {
    console.error("POST /api/auth/signup error:", error);
    return NextResponse.json({ error: "Failed to create account." }, { status: 500 });
  }
}
