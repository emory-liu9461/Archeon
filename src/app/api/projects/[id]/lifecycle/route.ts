import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  LIFECYCLE_TEMPLATES,
  classifyProject,
  type ClosingPhase,
} from "@/lib/project-lifecycle";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const action = String(body.action || "create");

    const project = await prisma.project.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        dealType: true,
        propertyCategory: true,
        status: true,
        closingPhase: true,
        sponsorContact: true,
      },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const classification = classifyProject(project);

    // 1. SEED STAGE CHECKLIST TAILORED TO PROJECT DEFINITION (Existing vs Value-Add vs New Build + Land)
    if (action === "seed_stage") {
      const stage: ClosingPhase = body.stage === "POST_CLOSE" ? "POST_CLOSE" : "PRE_CLOSE";
      const templates = LIFECYCLE_TEMPLATES[classification.projectType][stage];

      const existing = await prisma.projectLifecycleStep.findMany({
        where: { projectId: project.id, stage },
        select: { title: true },
      });
      const existingTitles = new Set(existing.map((e) => e.title.toLowerCase()));
      const toCreate = templates.filter((t) => !existingTitles.has(t.title.toLowerCase()));

      if (toCreate.length > 0) {
        await prisma.projectLifecycleStep.createMany({
          data: toCreate.map((t, idx) => ({
            projectId: project.id,
            stage: t.stage,
            title: t.title,
            category: t.category,
            ownerRole: t.ownerRole,
            status: "PENDING",
            dueDate: new Date(Date.now() + (idx + 1) * 10 * 24 * 60 * 60 * 1000),
            notes: t.notes,
          })),
        });
      }

      return NextResponse.json({ addedCount: toCreate.length, stage }, { status: 201 });
    }

    // 2. TRANSITION BETWEEN PRE-CLOSE AND POST-CLOSE
    if (action === "set_closing_phase") {
      const nextPhase: ClosingPhase =
        body.closingPhase === "POST_CLOSE" ? "POST_CLOSE" : "PRE_CLOSE";

      await prisma.$transaction([
        prisma.project.update({
          where: { id: project.id },
          data: {
            closingPhase: nextPhase,
            status: nextPhase === "POST_CLOSE" ? "CLOSED" : project.status === "CLOSED" ? "CLOSING" : project.status,
            ...(nextPhase === "POST_CLOSE" ? { capitalStackMode: "ACTUAL" } : {}),
          },
        }),
        prisma.dealNote.create({
          data: {
            projectId: project.id,
            authorName: String(body.actorName || project.sponsorContact),
            authorRole: "SPONSOR",
            content:
              nextPhase === "POST_CLOSE"
                ? `Transitioned ${project.name} (${classification.shortBadge}) from Pre-Close to Post-Close workflow. Capital Stack updated to Actual.`
                : `Returned ${project.name} to Pre-Close workflow.`,
          },
        }),
      ]);

      return NextResponse.json({ closingPhase: nextPhase });
    }

    // 3. CREATE CUSTOM PRE-CLOSE OR POST-CLOSE STEP
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Step title is required" }, { status: 400 });
    }
    const stage: ClosingPhase = body.stage === "POST_CLOSE" ? "POST_CLOSE" : "PRE_CLOSE";

    const step = await prisma.projectLifecycleStep.create({
      data: {
        projectId: project.id,
        stage,
        title,
        category: String(body.category || (stage === "PRE_CLOSE" ? "DILIGENCE" : "OPERATIONS")),
        ownerRole: String(body.ownerRole || "PROJECT_OWNER"),
        status: String(body.status || "PENDING"),
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        notes: body.notes ? String(body.notes).trim() : null,
      },
    });

    return NextResponse.json({ step }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/lifecycle error:", error);
    return NextResponse.json({ error: "Lifecycle request failed" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const stepId = String(body.stepId || "");
    const existing = await prisma.projectLifecycleStep.findFirst({
      where: { id: stepId, projectId: id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Lifecycle step not found" }, { status: 404 });
    }

    const status = String(body.status || existing.status);
    const step = await prisma.projectLifecycleStep.update({
      where: { id: existing.id },
      data: {
        status,
        completedAt: status === "DONE" ? new Date() : null,
      },
    });
    return NextResponse.json({ step });
  } catch (error) {
    console.error("PATCH /api/projects/[id]/lifecycle error:", error);
    return NextResponse.json({ error: "Failed to update lifecycle step" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const stepId = searchParams.get("stepId");
    if (!stepId) {
      return NextResponse.json({ error: "stepId is required" }, { status: 400 });
    }
    await prisma.projectLifecycleStep.deleteMany({ where: { id: stepId, projectId: id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/projects/[id]/lifecycle error:", error);
    return NextResponse.json({ error: "Failed to delete lifecycle step" }, { status: 500 });
  }
}
