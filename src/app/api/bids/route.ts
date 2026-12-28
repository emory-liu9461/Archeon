import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const createBidSchema = z.object({
  requirementId: z.string().min(1),
  providerId: z.string().min(1),
  summary: z.string().min(10),
  leadContact: z.string().min(2),
  turnaroundDays: z.coerce.number().int().positive(),

  // Non-lender fields
  feeAmount: z.coerce.number().positive().nullable().optional(),
  feeType: z.string().nullable().optional(),
  retainerAmount: z.coerce.number().min(0).nullable().optional(),
  deliverables: z.array(z.string()).optional(),

  // Lender fields
  loanAmount: z.coerce.number().positive().nullable().optional(),
  ltvPercent: z.coerce.number().positive().max(100).nullable().optional(),
  interestRate: z.coerce.number().positive().max(30).nullable().optional(),
  rateType: z.string().nullable().optional(),
  rateSpread: z.string().nullable().optional(),
  termYears: z.coerce.number().int().positive().nullable().optional(),
  amortizationYears: z.coerce.number().int().min(0).nullable().optional(),
  originationFeePct: z.coerce.number().min(0).max(10).nullable().optional(),
  recourse: z.string().nullable().optional(),
  prepayment: z.string().nullable().optional(),

  assumptions: z.string().nullable().optional(),
});

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = createBidSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid bid payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const requirement = await prisma.serviceRequirement.findUnique({
      where: { id: data.requirementId },
      include: { project: true },
    });
    if (!requirement) {
      return NextResponse.json({ error: "Service requirement not found" }, { status: 404 });
    }

    const provider = await prisma.provider.findUnique({
      where: { id: data.providerId },
      include: { feeAgreement: true },
    });
    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }
    if (!provider.feeAgreement) {
      return NextResponse.json(
        {
          error:
            "You must sign the Archeon Service Provider Fee & Non-Circumvention Agreement before submitting a proposal.",
          code: "FEE_AGREEMENT_REQUIRED",
        },
        { status: 403 }
      );
    }

    const bid = await prisma.bid.create({
      data: {
        requirementId: data.requirementId,
        providerId: data.providerId,
        status: "SUBMITTED",
        summary: data.summary,
        leadContact: data.leadContact,
        turnaroundDays: data.turnaroundDays,
        feeAmount: data.feeAmount ?? null,
        feeType: data.feeType ?? null,
        retainerAmount: data.retainerAmount ?? null,
        deliverables: data.deliverables ? JSON.stringify(data.deliverables) : null,
        loanAmount: data.loanAmount ?? null,
        ltvPercent: data.ltvPercent ?? null,
        interestRate: data.interestRate ?? null,
        rateType: data.rateType ?? null,
        rateSpread: data.rateSpread ?? null,
        termYears: data.termYears ?? null,
        amortizationYears: data.amortizationYears ?? null,
        originationFeePct: data.originationFeePct ?? null,
        recourse: data.recourse ?? null,
        prepayment: data.prepayment ?? null,
        assumptions: data.assumptions ?? null,
      },
      include: { provider: true },
    });

    // Update invitation status if invited
    await prisma.rfpInvitation.updateMany({
      where: {
        requirementId: data.requirementId,
        providerId: data.providerId,
      },
      data: { status: "BID_SUBMITTED" },
    });

    if (requirement.status === "OPEN") {
      await prisma.serviceRequirement.update({
        where: { id: data.requirementId },
        data: { status: "RFP_SENT" },
      });
    }

    await prisma.dealNote.create({
      data: {
        projectId: requirement.projectId,
        authorName: provider.name,
        authorRole: "PROVIDER",
        content: `Submitted a new ${requirement.category === "LENDER" ? "financing term sheet" : "service proposal"} for ${requirement.title}.`,
      },
    });

    return NextResponse.json({ bid }, { status: 201 });
  } catch (error) {
    console.error("POST /api/bids error:", error);
    return NextResponse.json({ error: "Failed to submit bid" }, { status: 500 });
  }
}
