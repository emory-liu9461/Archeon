import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const addRequirementSchema = z.object({
  category: z.string().min(2),
  title: z.string().min(3),
  priority: z.enum(["REQUIRED", "RECOMMENDED", "OPTIONAL"]).default("RECOMMENDED"),
  scopeSummary: z.string().min(5),
  targetBudget: z.coerce.number().positive().nullable().optional(),
  dueDate: z.string().optional(),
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

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const json = await req.json();
    const parsed = addRequirementSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid requirement payload" }, { status: 400 });
    }

    const firm = parsed.data.assignedFirmName?.trim() || null;

    const requirement = await prisma.serviceRequirement.create({
      data: {
        projectId,
        category: parsed.data.category,
        title: parsed.data.title,
        priority: parsed.data.priority,
        status: firm ? "AWARDED" : "OPEN",
        scopeSummary: parsed.data.scopeSummary,
        targetBudget: parsed.data.targetBudget ?? null,
        dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
        assignedFirmName: firm,
        assignedContactName: parsed.data.assignedContactName?.trim() || null,
        assignedContactEmail: parsed.data.assignedContactEmail?.trim() || null,
        assignedDeliverables: parsed.data.assignedDeliverables
          ? JSON.stringify(parsed.data.assignedDeliverables.map((s) => s.trim()).filter(Boolean))
          : null,
        neededInputsNote: parsed.data.neededInputsNote?.trim() || null,
        consultantProgress:
          parsed.data.consultantProgress ?? (firm ? "IN_PROGRESS" : "NOT_STARTED"),
      },
    });

    return NextResponse.json({ requirement }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/requirements error:", error);
    return NextResponse.json({ error: "Failed to add requirement" }, { status: 500 });
  }
}
