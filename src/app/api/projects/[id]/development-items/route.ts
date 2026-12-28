import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import {
  DEVELOPMENT_PHASES,
  getSuggestedPhaseSteps,
  type DevelopmentPhaseKey,
} from "@/lib/development-workflow";

const VALID_PHASES = new Set<string>(DEVELOPMENT_PHASES.map((p) => p.key));
const VALID_STATUSES = new Set([
  "NOT_STARTED",
  "IN_PROGRESS",
  "SUBMITTED",
  "APPROVED",
  "BLOCKED",
]);

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 140);
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const items = await prisma.developmentWorkItem.findMany({
      where: { projectId: id },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ items });
  } catch (error) {
    console.error("GET /api/projects/[id]/development-items error:", error);
    return NextResponse.json(
      { error: "Failed to load development work items" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const project = await prisma.project.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        closingPhase: true,
        sponsorContact: true,
        developmentManagerName: true,
        developmentManagerContact: true,
        allowDmUploads: true,
        developmentPhase: true,
        requirements: {
          select: {
            category: true,
            assignedFirmName: true,
            awardedBidId: true,
            bids: {
              select: {
                id: true,
                provider: { select: { name: true } },
              },
            },
          },
        },
      },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const contentType = req.headers.get("content-type") || "";
    let phase = project.developmentPhase || "PRE_DEVELOPMENT";
    let itemType = "CONSULTANT_DELIVERABLE";
    let title = "";
    let assignedCategory: string | null = null;
    let assignedPartyName: string | null = null;
    let status = "NOT_STARTED";
    let dueDate: Date | null = null;
    let budgetAmount: number | null = null;
    let actualAmount: number | null = null;
    let uploadedBy =
      project.developmentManagerContact || project.developmentManagerName || project.sponsorContact;
    let uploadedByRole = "DEVELOPMENT_MANAGER";
    let notes: string | null = null;
    let fileName: string | null = null;
    let fileUrl: string | null = null;
    let syncToVault = true;

    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      phase = String(fd.get("phase") || phase);
      itemType = String(fd.get("itemType") || itemType);
      title = String(fd.get("title") || "").trim();
      assignedCategory = String(fd.get("assignedCategory") || "").trim() || null;
      assignedPartyName = String(fd.get("assignedPartyName") || "").trim() || null;
      status = String(fd.get("status") || status);
      const dueStr = String(fd.get("dueDate") || "").trim();
      if (dueStr) {
        const parsed = new Date(dueStr);
        if (!Number.isNaN(parsed.getTime())) dueDate = parsed;
      }
      const budgetStr = String(fd.get("budgetAmount") || "").trim();
      if (budgetStr && Number.isFinite(Number(budgetStr))) budgetAmount = Number(budgetStr);
      const actualStr = String(fd.get("actualAmount") || "").trim();
      if (actualStr && Number.isFinite(Number(actualStr))) actualAmount = Number(actualStr);
      uploadedBy = String(fd.get("uploadedBy") || uploadedBy).trim();
      uploadedByRole = String(fd.get("uploadedByRole") || uploadedByRole).trim();
      notes = String(fd.get("notes") || "").trim() || null;
      syncToVault = fd.get("syncToVault") !== "false";

      const file = fd.get("file");
      if (file instanceof File && file.size > 0) {
        if (uploadedByRole === "DEVELOPMENT_MANAGER" && !project.allowDmUploads) {
          return NextResponse.json(
            { error: "Owner has disabled Development Manager file uploads for this project." },
            { status: 403 }
          );
        }
        const safeName = `${Date.now()}_${sanitizeFilename(file.name)}`;
        const uploadDir = path.join(process.cwd(), "public", "uploads", "development", project.id);
        await mkdir(uploadDir, { recursive: true });
        const bytes = Buffer.from(await file.arrayBuffer());
        await writeFile(path.join(uploadDir, safeName), bytes);
        fileName = file.name;
        fileUrl = `/uploads/development/${project.id}/${safeName}`;
      }
    } else {
      const body = await req.json();

      // Starter checklist seed for a given phase (all steps or a single suggested step)
      if (body.action === "seed_phase") {
        const targetPhase = String(body.phase || project.developmentPhase) as DevelopmentPhaseKey;
        if (!VALID_PHASES.has(targetPhase)) {
          return NextResponse.json({ error: "Invalid development phase" }, { status: 400 });
        }
        const isAcquired =
          project.closingPhase === "POST_CLOSE" || project.status === "CLOSED";
        let templates = getSuggestedPhaseSteps(targetPhase, { isAcquired });
        if (typeof body.templateTitle === "string" && body.templateTitle.trim()) {
          const wanted = body.templateTitle.trim().toLowerCase();
          templates = templates.filter((t) => t.title.toLowerCase() === wanted);
        }

        const firmByCategory = new Map<string, string>();
        for (const reqItem of project.requirements) {
          const awardedBid = reqItem.awardedBidId
            ? reqItem.bids.find((b) => b.id === reqItem.awardedBidId)
            : null;
          const firmName = reqItem.assignedFirmName || awardedBid?.provider.name || null;
          if (firmName && !firmByCategory.has(reqItem.category)) {
            firmByCategory.set(reqItem.category, firmName);
          }
        }

        const existing = await prisma.developmentWorkItem.findMany({
          where: { projectId: project.id, phase: targetPhase },
          select: { title: true },
        });
        const existingTitles = new Set(existing.map((e) => e.title.toLowerCase()));
        const toCreate = templates.filter((t) => !existingTitles.has(t.title.toLowerCase()));

        if (toCreate.length > 0) {
          const actorName = String(
            body.uploadedBy ||
              project.developmentManagerContact ||
              project.sponsorContact
          );
          const actorRole = String(body.uploadedByRole || "DEVELOPMENT_MANAGER");
          await prisma.developmentWorkItem.createMany({
            data: toCreate.map((t, idx) => ({
              projectId: project.id,
              phase: t.phase,
              itemType: t.itemType,
              title: t.title,
              assignedCategory: t.assignedCategory,
              assignedPartyName: firmByCategory.get(t.assignedCategory) ?? null,
              status: "NOT_STARTED",
              dueDate: new Date(Date.now() + (idx + 1) * 14 * 24 * 60 * 60 * 1000),
              uploadedBy: actorName,
              uploadedByRole: actorRole,
              notes: t.notes,
            })),
          });
        }
        const items = await prisma.developmentWorkItem.findMany({
          where: { projectId: project.id },
          orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        });
        return NextResponse.json({ addedCount: toCreate.length, items }, { status: 201 });
      }

      phase = String(body.phase || phase);
      itemType = String(body.itemType || itemType);
      title = String(body.title || "").trim();
      assignedCategory = body.assignedCategory ? String(body.assignedCategory).trim() : null;
      assignedPartyName = body.assignedPartyName ? String(body.assignedPartyName).trim() : null;
      status = String(body.status || status);
      if (body.dueDate) {
        const parsed = new Date(body.dueDate);
        if (!Number.isNaN(parsed.getTime())) dueDate = parsed;
      }
      if (body.budgetAmount !== undefined && body.budgetAmount !== "" && body.budgetAmount !== null) {
        const n = Number(body.budgetAmount);
        if (Number.isFinite(n)) budgetAmount = n;
      }
      if (body.actualAmount !== undefined && body.actualAmount !== "" && body.actualAmount !== null) {
        const n = Number(body.actualAmount);
        if (Number.isFinite(n)) actualAmount = n;
      }
      if (body.uploadedBy) uploadedBy = String(body.uploadedBy).trim();
      if (body.uploadedByRole) uploadedByRole = String(body.uploadedByRole).trim();
      if (typeof body.notes === "string") notes = body.notes.trim() || null;
      syncToVault = body.syncToVault !== false;
    }

    if (!title) {
      return NextResponse.json({ error: "Work item title is required" }, { status: 400 });
    }
    if (!VALID_PHASES.has(phase)) {
      return NextResponse.json({ error: "Invalid development phase" }, { status: 400 });
    }
    if (!VALID_STATUSES.has(status)) {
      status = "NOT_STARTED";
    }

    const created = await prisma.developmentWorkItem.create({
      data: {
        projectId: project.id,
        phase,
        itemType,
        title,
        assignedCategory,
        assignedPartyName,
        status,
        dueDate,
        completedAt: status === "APPROVED" ? new Date() : null,
        budgetAmount,
        actualAmount,
        fileName,
        fileUrl,
        uploadedBy,
        uploadedByRole,
        notes,
      },
    });

    // If a file was attached and syncToVault is enabled, mirror into ProjectDocument vault
    if (fileUrl && fileName && syncToVault) {
      const relevant = assignedCategory
        ? Array.from(new Set([assignedCategory, "PROJECT_MANAGER", "LENDER"]))
        : ["PROJECT_MANAGER", "LENDER", "ARCHITECT"];
      const docType =
        itemType === "DESIGN_SUBMISSION"
          ? "ARCHITECTURAL_PLANS"
          : itemType === "CONSTRUCTION_DRAW"
            ? "COST_BUDGET"
            : itemType === "PERMIT_APPROVAL"
              ? "ZONING_APPROVAL"
              : "CUSTOM_DOCUMENT";

      const roleDisplay =
        uploadedByRole === "DEVELOPMENT_MANAGER"
          ? "Development Manager"
          : uploadedByRole === "OWNER_DM"
            ? "Owner · Development Manager"
            : uploadedByRole === "CO_DM"
              ? "Owner · Co-Development Manager"
              : "Owner";

      await prisma.projectDocument.create({
        data: {
          projectId: project.id,
          docType,
          title: `[Dev · ${phase.replace(/_/g, " ")}] ${title}`,
          status: "UPLOADED",
          summaryData: JSON.stringify({
            Phase: phase,
            Type: itemType,
            Party: assignedPartyName || assignedCategory || "Development Team",
            ...(budgetAmount ? { Budget: `CA$${budgetAmount.toLocaleString("en-CA")}` } : {}),
          }),
          fileName,
          fileUrl,
          relevantCategories: JSON.stringify(relevant),
          shareWithInvited: true,
          accessScope: "DISCIPLINE_SCOPED",
          uploadedBy: `${uploadedBy} (${roleDisplay})`,
          uploadedByRole,
          sourceCategory: uploadedByRole === "DEVELOPMENT_MANAGER" ? "PROJECT_MANAGER" : null,
        },
      });
    }

    await prisma.dealNote.create({
      data: {
        projectId: project.id,
        authorName: uploadedBy,
        authorRole: uploadedByRole === "DEVELOPMENT_MANAGER" ? "DEVELOPMENT_MANAGER" : "SPONSOR",
        content: `Added development work item (${phase.replace(/_/g, " ")}): "${title}"${assignedPartyName ? ` — assigned to ${assignedPartyName}` : ""}.`,
      },
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/development-items error:", error);
    return NextResponse.json(
      { error: "Failed to create development work item" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const itemId = String(body.itemId || "");
    if (!itemId) {
      return NextResponse.json({ error: "itemId is required" }, { status: 400 });
    }

    const existing = await prisma.developmentWorkItem.findFirst({
      where: { id: itemId, projectId: id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Development work item not found" }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};
    if (typeof body.title === "string" && body.title.trim()) {
      updateData.title = body.title.trim();
    }
    if (typeof body.phase === "string" && VALID_PHASES.has(body.phase)) {
      updateData.phase = body.phase;
    }
    if (typeof body.itemType === "string" && body.itemType.trim()) {
      updateData.itemType = body.itemType.trim();
    }
    if (body.assignedCategory !== undefined) {
      updateData.assignedCategory = body.assignedCategory ? String(body.assignedCategory) : null;
    }
    if (body.assignedPartyName !== undefined) {
      updateData.assignedPartyName = body.assignedPartyName
        ? String(body.assignedPartyName).trim()
        : null;
    }
    if (typeof body.status === "string" && VALID_STATUSES.has(body.status)) {
      updateData.status = body.status;
      updateData.completedAt = body.status === "APPROVED" ? new Date() : null;
    }
    if (body.dueDate !== undefined) {
      if (!body.dueDate) {
        updateData.dueDate = null;
      } else {
        const d = new Date(body.dueDate);
        if (!Number.isNaN(d.getTime())) updateData.dueDate = d;
      }
    }
    if (body.budgetAmount !== undefined) {
      updateData.budgetAmount =
        body.budgetAmount === "" || body.budgetAmount === null
          ? null
          : Number.isFinite(Number(body.budgetAmount))
            ? Number(body.budgetAmount)
            : null;
    }
    if (body.actualAmount !== undefined) {
      updateData.actualAmount =
        body.actualAmount === "" || body.actualAmount === null
          ? null
          : Number.isFinite(Number(body.actualAmount))
            ? Number(body.actualAmount)
            : null;
    }
    if (body.notes !== undefined) {
      updateData.notes = typeof body.notes === "string" ? body.notes.trim() || null : null;
    }

    const updated = await prisma.developmentWorkItem.update({
      where: { id: existing.id },
      data: updateData,
    });

    return NextResponse.json({ item: updated });
  } catch (error) {
    console.error("PATCH /api/projects/[id]/development-items error:", error);
    return NextResponse.json(
      { error: "Failed to update development work item" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const itemId = searchParams.get("itemId");
    if (!itemId) {
      return NextResponse.json({ error: "itemId query param is required" }, { status: 400 });
    }

    const existing = await prisma.developmentWorkItem.findFirst({
      where: { id: itemId, projectId: id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Development work item not found" }, { status: 404 });
    }

    await prisma.developmentWorkItem.delete({ where: { id: existing.id } });
    return NextResponse.json({ deleted: true, id: existing.id });
  } catch (error) {
    console.error("DELETE /api/projects/[id]/development-items error:", error);
    return NextResponse.json(
      { error: "Failed to delete development work item" },
      { status: 500 }
    );
  }
}
