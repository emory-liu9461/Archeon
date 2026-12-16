import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const updateRequirementSchema = z.object({
  title: z.string().min(2).optional(),
  scopeSummary: z.string().min(2).optional(),
  priority: z.enum(["REQUIRED", "RECOMMENDED", "OPTIONAL"]).optional(),
  status: z.enum(["OPEN", "RFP_SENT", "SHORTLISTED", "AWARDED"]).optional(),
  targetBudget: z.coerce.number().min(0).nullable().optional(),
  dueDate: z.string().nullable().optional(),
  assignedFirmName: z.string().nullable().optional(),
  assignedContactName: z.string().nullable().optional(),
  assignedContactEmail: z.string().nullable().optional(),
  assignedDeliverables: z.array(z.string()).optional(),
  neededInputsNote: z.string().nullable().optional(),
  consultantProgress: z
    .enum([
      "NOT_STARTED",
      "WAITING_ON_INPUTS",
      "IN_PROGRESS",
      "IN_REVIEW",
      "COMPLETED",
    ])
    .optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const json = await req.json();
    const parsed = updateRequirementSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid consultant update payload" },
        { status: 400 }
      );
    }

    const existing = await prisma.serviceRequirement.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Consultant mandate not found" }, { status: 404 });
    }

    const d = parsed.data;
    const data: Record<string, unknown> = {};

    if (d.title !== undefined) data.title = d.title.trim();
    if (d.scopeSummary !== undefined) data.scopeSummary = d.scopeSummary.trim();
    if (d.priority !== undefined) data.priority = d.priority;
    if (d.status !== undefined) data.status = d.status;
    if (d.targetBudget !== undefined) data.targetBudget = d.targetBudget;
    if (d.dueDate !== undefined) {
      data.dueDate = d.dueDate ? new Date(d.dueDate) : null;
    }
    if (d.assignedFirmName !== undefined) {
      const cleaned = d.assignedFirmName?.trim() || null;
      data.assignedFirmName = cleaned;
      // When an owner assigns an existing external consultant and progress is NOT_STARTED, move status & progress cleanly
      if (cleaned && existing.status === "OPEN" && d.status === undefined) {
        data.status = "AWARDED";
      }
      if (cleaned && existing.consultantProgress === "NOT_STARTED" && d.consultantProgress === undefined) {
        data.consultantProgress = "IN_PROGRESS";
      }
    }
    if (d.assignedContactName !== undefined) {
      data.assignedContactName = d.assignedContactName?.trim() || null;
    }
    if (d.assignedContactEmail !== undefined) {
      data.assignedContactEmail = d.assignedContactEmail?.trim() || null;
    }
    if (d.assignedDeliverables !== undefined) {
      data.assignedDeliverables = JSON.stringify(
        d.assignedDeliverables.map((item) => item.trim()).filter(Boolean)
      );
    }
    if (d.neededInputsNote !== undefined) {
      data.neededInputsNote = d.neededInputsNote?.trim() || null;
    }
    if (d.consultantProgress !== undefined) {
      data.consultantProgress = d.consultantProgress;
    }

    const requirement = await prisma.serviceRequirement.update({
      where: { id },
      data,
    });

    return NextResponse.json({ requirement });
  } catch (error) {
    console.error("PATCH /api/requirements/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update consultant mandate" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.serviceRequirement.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/requirements/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to remove consultant mandate" },
      { status: 500 }
    );
  }
}
