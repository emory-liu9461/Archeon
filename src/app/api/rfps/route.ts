import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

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
        content: `Dispatched RFP for ${requirement.title} to ${created.map((c) => c.provider.name).join(", ")}.`,
      },
    });

    return NextResponse.json({ invitations: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/rfps error:", error);
    return NextResponse.json({ error: "Failed to dispatch RFPs" }, { status: 500 });
  }
}
