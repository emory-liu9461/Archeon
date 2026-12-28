import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildProviderFeeAgreementTerms } from "@/lib/monetization";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const provider = await prisma.provider.findUnique({ where: { id } });
    if (!provider) {
      return NextResponse.json({ error: "Service provider not found" }, { status: 404 });
    }

    const signedByName = String(body.signedByName || "").trim();
    const signedByTitle = String(body.signedByTitle || "").trim();
    const signedByEmail = String(body.signedByEmail || provider.contactEmail).trim();
    const acceptedTerms = Boolean(body.acceptedTerms);
    const acceptedOffPlatformClause = Boolean(body.acceptedOffPlatformClause);

    if (!signedByName || !signedByTitle) {
      return NextResponse.json(
        { error: "Full signatory name and title are required to bind the firm." },
        { status: 400 }
      );
    }
    if (!acceptedTerms || !acceptedOffPlatformClause) {
      return NextResponse.json(
        {
          error:
            "You must accept both the Lead Discovery / Fee Schedule and the Off-Platform Payment Entitlement & Non-Circumvention clauses.",
        },
        { status: 400 }
      );
    }

    const terms = buildProviderFeeAgreementTerms({
      firmName: provider.name,
      serviceCategory: provider.category,
    });

    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "local-test";
    const userAgent = req.headers.get("user-agent")?.slice(0, 180) || null;

    const agreement = await prisma.providerFeeAgreement.upsert({
      where: { providerId: provider.id },
      update: {
        agreementVersion: terms.version,
        signedByName,
        signedByTitle,
        signedByEmail,
        firmName: provider.name,
        agreedIntroFeeCad: terms.introFeeCad,
        agreedAwardFeeCad: terms.awardFeeCad,
        nonCircumventionMonths: terms.nonCircumventionMonths,
        acceptedOffPlatformClause: true,
        ipAddress,
        userAgent,
        signedAt: new Date(),
      },
      create: {
        providerId: provider.id,
        agreementVersion: terms.version,
        signedByName,
        signedByTitle,
        signedByEmail,
        firmName: provider.name,
        agreedIntroFeeCad: terms.introFeeCad,
        agreedAwardFeeCad: terms.awardFeeCad,
        nonCircumventionMonths: terms.nonCircumventionMonths,
        acceptedOffPlatformClause: true,
        ipAddress,
        userAgent,
      },
    });

    return NextResponse.json({ agreement }, { status: 201 });
  } catch (error) {
    console.error("POST /api/providers/[id]/fee-agreement error:", error);
    return NextResponse.json(
      { error: "Failed to record signed fee agreement" },
      { status: 500 }
    );
  }
}
