import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { STANDARD_CANADIAN_CLOSING_CONDITIONS } from "@/lib/workflow-intelligence";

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
      select: { id: true, name: true, sponsorName: true, sponsorContact: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Seed standard Canadian Lender CPs
    if (action === "seed_standard") {
      const existing = await prisma.closingCondition.findMany({
        where: { projectId: project.id },
        select: { code: true },
      });
      const existingCodes = new Set(existing.map((e) => e.code));
      const toCreate = STANDARD_CANADIAN_CLOSING_CONDITIONS.filter(
        (c) => !existingCodes.has(c.code)
      );

      if (toCreate.length > 0) {
        await prisma.closingCondition.createMany({
          data: toCreate.map((c, idx) => ({
            projectId: project.id,
            code: c.code,
            title: c.title,
            category: c.category,
            responsibleRole: c.responsibleRole,
            blocking: c.blocking,
            status: "PENDING",
            dueDate: new Date(Date.now() + (idx + 1) * 7 * 24 * 60 * 60 * 1000),
            notes: c.notes,
          })),
        });
      }
      return NextResponse.json({ addedCount: toCreate.length }, { status: 201 });
    }

    // One-click Reliance Letter / Letter of Transmittal request
    if (action === "request_reliance_letter") {
      const targetCategory = String(body.targetCategory || "APPRAISER");
      const targetFirm = String(body.targetFirm || "Assigned Consultant").trim();
      const lenderName = String(body.lenderName || "Senior Lender").trim();
      const linkedDocumentId = body.linkedDocumentId ? String(body.linkedDocumentId) : null;
      const reportTitle = String(body.reportTitle || "Technical / Valuation Report").trim();
      const requesterName = String(body.requesterName || project.sponsorContact).trim();

      const request = await prisma.interPartyRequest.create({
        data: {
          projectId: project.id,
          requestType: "RELIANCE_LETTER",
          fromRole: "PROJECT_OWNER",
          fromName: `${requesterName} (${project.sponsorName})`,
          toRole: "SERVICE_PROVIDER",
          toCategory: targetCategory,
          toName: targetFirm,
          subject: `Reliance Letter Request: ${reportTitle} → ${lenderName}`,
          details: `Please issue a formal Lender Reliance Letter / Letter of Transmittal for "${reportTitle}" addressed to ${lenderName} (and its successors/assigns) to satisfy Closing Conditions Precedent for ${project.name}.`,
          linkedDocumentId,
          status: "OPEN",
        },
      });

      await prisma.dealNote.create({
        data: {
          projectId: project.id,
          authorName: requesterName,
          authorRole: "SPONSOR",
          content: `Requested Lender Reliance Letter from ${targetFirm} (${targetCategory}) for "${reportTitle}" addressed to ${lenderName}.`,
        },
      });

      return NextResponse.json({ request }, { status: 201 });
    }

    // Create custom CP
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Condition title is required" }, { status: 400 });
    }
    const existingCount = await prisma.closingCondition.count({ where: { projectId: project.id } });
    const code = String(body.code || `CP-${String(existingCount + 1).padStart(2, "0")}`).trim();

    const condition = await prisma.closingCondition.create({
      data: {
        projectId: project.id,
        code,
        title,
        category: String(body.category || "LENDER"),
        responsibleRole: String(body.responsibleRole || "Project Owner").trim(),
        blocking: body.blocking !== false,
        status: String(body.status || "PENDING"),
        linkedDocumentId: body.linkedDocumentId ? String(body.linkedDocumentId) : null,
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        notes: body.notes ? String(body.notes).trim() : null,
      },
    });

    return NextResponse.json({ condition }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/closing-conditions error:", error);
    return NextResponse.json({ error: "Closing condition request failed" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const conditionId = String(body.conditionId || "");
    const existing = await prisma.closingCondition.findFirst({
      where: { id: conditionId, projectId: id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Closing condition not found" }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};
    if (typeof body.status === "string") {
      updateData.status = body.status;
      updateData.satisfiedAt =
        body.status === "SATISFIED" || body.status === "WAIVED" ? new Date() : null;
    }
    if (body.linkedDocumentId !== undefined) {
      updateData.linkedDocumentId = body.linkedDocumentId || null;
    }
    if (typeof body.blocking === "boolean") {
      updateData.blocking = body.blocking;
    }
    if (typeof body.notes === "string") {
      updateData.notes = body.notes.trim() || null;
    }

    const condition = await prisma.closingCondition.update({
      where: { id: existing.id },
      data: updateData,
    });
    return NextResponse.json({ condition });
  } catch (error) {
    console.error("PATCH /api/projects/[id]/closing-conditions error:", error);
    return NextResponse.json({ error: "Failed to update condition" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const conditionId = searchParams.get("conditionId");
    if (!conditionId) {
      return NextResponse.json({ error: "conditionId is required" }, { status: 400 });
    }
    await prisma.closingCondition.deleteMany({
      where: { id: conditionId, projectId: id },
    });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/projects/[id]/closing-conditions error:", error);
    return NextResponse.json({ error: "Failed to delete condition" }, { status: 500 });
  }
}
