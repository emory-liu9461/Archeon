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

    const requirement = await prisma.serviceRequirement.create({
      data: {
        projectId,
        category: parsed.data.category,
        title: parsed.data.title,
        priority: parsed.data.priority,
        scopeSummary: parsed.data.scopeSummary,
        targetBudget: parsed.data.targetBudget ?? null,
        dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
      },
    });

    return NextResponse.json({ requirement }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/requirements error:", error);
    return NextResponse.json({ error: "Failed to add requirement" }, { status: 500 });
  }
}
