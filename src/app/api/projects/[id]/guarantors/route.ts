import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const attachGuarantorSchema = z.object({
  guarantorId: z.string().min(1),
  guaranteeType: z
    .enum([
      "FULL_RECOURSE",
      "LIMITED_RECOURSE",
      "NON_RECOURSE_CARVEOUT",
      "COMPLETION_GUARANTEE",
      "SPONSOR_ONLY",
    ])
    .default("LIMITED_RECOURSE"),
  guaranteePct: z.coerce.number().min(0).max(100).nullable().optional(),
  shareWithLenders: z.boolean().default(true),
});

async function syncSponsorDocument(projectId: string) {
  const links = await prisma.projectGuarantor.findMany({
    where: { projectId },
    include: { guarantor: true },
    orderBy: { createdAt: "asc" },
  });
  if (links.length === 0) return;

  const totalNetWorth = links.reduce((sum, l) => sum + (l.guarantor.netWorth || 0), 0);
  const totalLiquidity = links.reduce((sum, l) => sum + (l.guarantor.liquidAssets || 0), 0);
  const maxAum = Math.max(...links.map((l) => l.guarantor.aumManaged ?? 0), 0);
  const names = links
    .map(
      (l) =>
        `${l.guarantor.fullName} (${l.guarantor.organizationName}${
          l.guaranteePct ? `, ${l.guaranteePct}%` : ""
        })`
    )
    .join("; ");
  const docsAttached = links.flatMap((l) =>
    [l.guarantor.pfsFileName, l.guarantor.noaFileName, l.guarantor.sreoFileName].filter(Boolean)
  );

  const summary = `Attached ${links.length} reusable Canadian guarantor profile${
    links.length === 1 ? "" : "s"
  }: ${names}. Combined Personal Net Worth: CA$${(totalNetWorth / 1_000_000).toFixed(
    1
  )}M · Combined Unencumbered Liquidity: CA$${(totalLiquidity / 1_000_000).toFixed(1)}M${
    maxAum > 0 ? ` · Platform AUM: CA$${(maxAum / 1_000_000).toFixed(0)}M` : ""
  }.${docsAttached.length > 0 ? ` Verified files on profile: ${docsAttached.slice(0, 4).join(", ")}.` : ""}`;

  const existingDoc = await prisma.projectDocument.findFirst({
    where: { projectId, docType: "OWNER_SPONSOR_INFO" },
  });

  if (existingDoc) {
    await prisma.projectDocument.update({
      where: { id: existingDoc.id },
      data: {
        status: "VERIFIED",
        summaryData: summary,
        relevantCategories: JSON.stringify([
          "LENDER",
          "MORTGAGE_BROKER",
          "EQUITY_RAISER",
          "LEGAL_COUNSEL",
          "INSURANCE",
        ]),
        shareWithInvited: true,
      },
    });
  } else {
    await prisma.projectDocument.create({
      data: {
        projectId,
        docType: "OWNER_SPONSOR_INFO",
        title: "Attached Guarantor & Sponsor Underwriting Package",
        status: "VERIFIED",
        summaryData: summary,
        relevantCategories: JSON.stringify([
          "LENDER",
          "MORTGAGE_BROKER",
          "EQUITY_RAISER",
          "LEGAL_COUNSEL",
          "INSURANCE",
        ]),
        shareWithInvited: true,
        accessScope: "DISCIPLINE_SCOPED",
        uploadedBy: links[0].guarantor.fullName,
        uploadedByRole: "PROJECT_OWNER",
      },
    });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const json = await req.json();
    const parsed = attachGuarantorSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid guarantor attachment payload" },
        { status: 400 }
      );
    }

    const link = await prisma.projectGuarantor.upsert({
      where: {
        projectId_guarantorId: {
          projectId,
          guarantorId: parsed.data.guarantorId,
        },
      },
      update: {
        guaranteeType: parsed.data.guaranteeType,
        guaranteePct: parsed.data.guaranteePct ?? null,
        shareWithLenders: parsed.data.shareWithLenders,
      },
      create: {
        projectId,
        guarantorId: parsed.data.guarantorId,
        guaranteeType: parsed.data.guaranteeType,
        guaranteePct: parsed.data.guaranteePct ?? null,
        shareWithLenders: parsed.data.shareWithLenders,
      },
      include: { guarantor: true },
    });

    await syncSponsorDocument(projectId);

    return NextResponse.json({ projectGuarantor: link }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/guarantors error:", error);
    return NextResponse.json(
      { error: "Failed to attach guarantor profile to project" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const url = new URL(req.url);
    const guarantorId = url.searchParams.get("guarantorId");
    if (!guarantorId) {
      return NextResponse.json({ error: "guarantorId query param is required" }, { status: 400 });
    }

    await prisma.projectGuarantor.deleteMany({
      where: { projectId, guarantorId },
    });

    await syncSponsorDocument(projectId);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/projects/[id]/guarantors error:", error);
    return NextResponse.json(
      { error: "Failed to remove guarantor from project" },
      { status: 500 }
    );
  }
}
