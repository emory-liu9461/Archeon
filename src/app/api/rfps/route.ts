import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { computeIntroductionFee, generateInvoiceNumber } from "@/lib/monetization";

const rfpSchema = z.object({
  requirementId: z.string().min(1),
  providerIds: z.array(z.string().min(1)).min(1),
  message: z.string().optional(),
  matchScores: z.record(z.string(), z.number()).optional(),
});

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = rfpSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid RFP request" }, { status: 400 });
    }

    const { requirementId, providerIds, message, matchScores } = parsed.data;
    const requirement = await prisma.serviceRequirement.findUnique({
      where: { id: requirementId },
      include: { project: true },
    });

    if (!requirement) {
      return NextResponse.json({ error: "Service requirement not found" }, { status: 404 });
    }

    const created = [];
    const createdIntroFees = [];
    for (const providerId of providerIds) {
      const inv = await prisma.rfpInvitation.upsert({
        where: {
          requirementId_providerId: {
            requirementId,
            providerId,
          },
        },
        update: {
          message: message ?? undefined,
          matchScore: matchScores?.[providerId] ?? undefined,
        },
        create: {
          requirementId,
          providerId,
          status: "INVITED",
          message: message || `Invited to submit a proposal for ${requirement.title} on ${requirement.project.name}.`,
          matchScore: matchScores?.[providerId] ?? 85,
        },
        include: { provider: true },
      });
      created.push(inv);

      // Record test-mode Platform Introduction Fee on Owner <-> Provider connection
      const existingFee = await prisma.introductionFee.findFirst({
        where: {
          projectId: requirement.projectId,
          providerId,
          triggerType: "INVITATION_CONNECTION",
        },
      });
      if (!existingFee) {
        const computed = computeIntroductionFee({
          serviceCategory: requirement.category,
          triggerType: "INVITATION_CONNECTION",
        });
        const fee = await prisma.introductionFee.create({
          data: {
            projectId: requirement.projectId,
            requirementId: requirement.id,
            providerId,
            ownerUserId: requirement.project.ownerUserId,
            triggerType: "INVITATION_CONNECTION",
            serviceCategory: requirement.category,
            payerRole: computed.payerRole,
            feeAmountCad: computed.feeAmountCad,
            feeBasis: computed.feeBasis,
            status: "INVOICED",
            invoiceNumber: generateInvoiceNumber("INT"),
            notes: `Auto-generated on RFP introduction for ${requirement.title}.`,
          },
        });
        createdIntroFees.push(fee);
      }
    }

    if (requirement.status === "OPEN") {
      await prisma.serviceRequirement.update({
        where: { id: requirementId },
        data: { status: "RFP_SENT" },
      });
    }

    await prisma.dealNote.create({
      data: {
        projectId: requirement.projectId,
        authorName: requirement.project.sponsorContact,
        authorRole: "SYSTEM",
        content: `Dispatched RFP for ${requirement.title} to ${created.map((c) => c.provider.name).join(", ")}${createdIntroFees.length > 0 ? ` (${createdIntroFees.length} test intro fee invoice${createdIntroFees.length === 1 ? "" : "s"} logged)` : ""}.`,
      },
    });

    return NextResponse.json(
      { invitations: created, introductionFees: createdIntroFees },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/rfps error:", error);
    return NextResponse.json({ error: "Failed to dispatch RFPs" }, { status: 500 });
  }
}
