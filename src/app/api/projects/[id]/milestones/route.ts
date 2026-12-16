import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const createMilestoneSchema = z.object({
  title: z.string().min(3),
  phase: z.enum([
    "FINANCING",
    "LEGAL_TITLE",
    "VALUATION_TECHNICAL",
    "ENTITLEMENTS_PLANNING",
    "CLOSING",
  ]),
  ownerName: z.string().min(2),
  dueDate: z.string(),
  notes: z.string().optional(),
  requirementId: z.string().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const json = await req.json();
    const parsed = createMilestoneSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid milestone payload" }, { status: 400 });
    }

    const milestone = await prisma.milestone.create({
      data: {
        projectId,
        requirementId: parsed.data.requirementId ?? null,
        title: parsed.data.title,
        phase: parsed.data.phase,
        ownerName: parsed.data.ownerName,
        dueDate: new Date(parsed.data.dueDate),
        notes: parsed.data.notes ?? null,
        status: "PENDING",
      },
    });

    return NextResponse.json({ milestone }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/milestones error:", error);
    return NextResponse.json({ error: "Failed to create milestone" }, { status: 500 });
  }
}
