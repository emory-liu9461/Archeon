import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const updateMilestoneSchema = z.object({
  status: z.enum(["PENDING", "IN_PROGRESS", "IN_REVIEW", "COMPLETED", "BLOCKED"]).optional(),
  notes: z.string().optional(),
  ownerName: z.string().optional(),
  dueDate: z.string().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const json = await req.json();
    const parsed = updateMilestoneSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid milestone update" }, { status: 400 });
    }

    const milestone = await prisma.milestone.update({
      where: { id },
      data: {
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
        ...(parsed.data.ownerName ? { ownerName: parsed.data.ownerName } : {}),
        ...(parsed.data.dueDate ? { dueDate: new Date(parsed.data.dueDate) } : {}),
      },
    });

    return NextResponse.json({ milestone });
  } catch (error) {
    console.error("PATCH /api/milestones/[id] error:", error);
    return NextResponse.json({ error: "Failed to update milestone" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.milestone.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/milestones/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete milestone" }, { status: 500 });
  }
}
