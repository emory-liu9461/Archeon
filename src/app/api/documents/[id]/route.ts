import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const contentType = req.headers.get("content-type") || "";
    const existing = await prisma.projectDocument.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const summaryData = formData.get("summaryData");
      const status = formData.get("status");
      const title = formData.get("title");
      const shareWithInvited = formData.get("shareWithInvited");
      const uploadedBy = formData.get("uploadedBy");

      if (typeof summaryData === "string" && summaryData.trim()) {
        updateData.summaryData = summaryData.trim();
      }
      if (typeof status === "string" && status.trim()) {
        updateData.status = status.trim();
      }
      if (typeof title === "string" && title.trim()) {
        updateData.title = title.trim();
      }
      if (typeof shareWithInvited === "string") {
        updateData.shareWithInvited = shareWithInvited !== "false";
      }
      if (typeof uploadedBy === "string" && uploadedBy.trim()) {
        updateData.uploadedBy = uploadedBy.trim();
      }

      const syncRaw = formData.get("syncStats");
      if (typeof syncRaw === "string" && syncRaw.trim()) {
        try {
          const syncStats = JSON.parse(syncRaw) as Record<string, unknown>;
          const projectUpdate: Record<string, unknown> = {};
          if (typeof syncStats.squareFeet === "number" && syncStats.squareFeet > 0) projectUpdate.squareFeet = Math.round(syncStats.squareFeet);
          if (typeof syncStats.lotAreaSqFt === "number" && syncStats.lotAreaSqFt > 0) projectUpdate.lotAreaSqFt = Math.round(syncStats.lotAreaSqFt);
          if (typeof syncStats.storeys === "number" && syncStats.storeys > 0) projectUpdate.storeys = Math.round(syncStats.storeys);
          if (typeof syncStats.units === "number" && syncStats.units > 0) projectUpdate.units = Math.round(syncStats.units);
          if (typeof syncStats.inPlaceNoi === "number" && syncStats.inPlaceNoi > 0) projectUpdate.inPlaceNoi = syncStats.inPlaceNoi;
          if (typeof syncStats.occupancyPct === "number" && syncStats.occupancyPct >= 0) projectUpdate.occupancyPct = syncStats.occupancyPct;
          if (typeof syncStats.waltYears === "number" && syncStats.waltYears >= 0) projectUpdate.waltYears = syncStats.waltYears;
          if (typeof syncStats.zoningCode === "string" && syncStats.zoningCode.trim()) projectUpdate.zoningCode = syncStats.zoningCode.trim();
          if (Object.keys(projectUpdate).length > 0) {
            projectUpdate.statsVerifiedFromDocs = true;
            await prisma.project.update({ where: { id: existing.projectId }, data: projectUpdate });
          }
        } catch {
          // ignore malformed syncStats
        }
      }

      const file = formData.get("file");
      const changeNoteRaw = formData.get("changeNote");
      if (file && file instanceof File && file.size > 0) {
        const existingVersions = await prisma.documentVersion.findMany({
          where: { documentId: existing.id },
          orderBy: { versionNumber: "desc" },
        });
        // Preserve v1 snapshot if not yet stored and document already had content
        if (existingVersions.length === 0 && existing.status !== "REQUESTED") {
          await prisma.documentVersion.create({
            data: {
              documentId: existing.id,
              versionNumber: existing.versionNumber || 1,
              fileName: existing.fileName,
              fileUrl: existing.fileUrl,
              summaryData: existing.summaryData,
              changeNote: existing.latestChangeNote || "Initial version",
              uploadedBy: existing.uploadedBy,
              uploadedByRole: existing.uploadedByRole,
              createdAt: existing.createdAt,
            },
          });
        }

        const nextVer =
          existing.status === "REQUESTED"
            ? 1
            : Math.max(existing.versionNumber || 1, existingVersions[0]?.versionNumber ?? 1) + 1;

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const uniqueName = `${Date.now()}-v${nextVer}-${safeName}`;
        const uploadDir = path.join(process.cwd(), "public", "uploads", existing.projectId);
        await mkdir(uploadDir, { recursive: true });
        await writeFile(path.join(uploadDir, uniqueName), buffer);
        updateData.fileName = file.name;
        updateData.fileUrl = `/uploads/${existing.projectId}/${uniqueName}`;
        updateData.versionNumber = nextVer;
        const noteText =
          typeof changeNoteRaw === "string" && changeNoteRaw.trim()
            ? changeNoteRaw.trim()
            : nextVer === 1
              ? "Initial upload (v1)"
              : `Updated file (v${nextVer})`;
        updateData.latestChangeNote = noteText;
        if (!updateData.status || updateData.status === "REQUESTED") {
          updateData.status = "VERIFIED";
        }

        await prisma.documentVersion.upsert({
          where: {
            documentId_versionNumber: {
              documentId: existing.id,
              versionNumber: nextVer,
            },
          },
          update: {
            fileName: file.name,
            fileUrl: `/uploads/${existing.projectId}/${uniqueName}`,
            summaryData:
              typeof updateData.summaryData === "string"
                ? updateData.summaryData
                : existing.summaryData,
            changeNote: noteText,
            uploadedBy:
              typeof updateData.uploadedBy === "string"
                ? updateData.uploadedBy
                : existing.uploadedBy,
          },
          create: {
            documentId: existing.id,
            versionNumber: nextVer,
            fileName: file.name,
            fileUrl: `/uploads/${existing.projectId}/${uniqueName}`,
            summaryData:
              typeof updateData.summaryData === "string"
                ? updateData.summaryData
                : existing.summaryData,
            changeNote: noteText,
            uploadedBy:
              typeof updateData.uploadedBy === "string"
                ? updateData.uploadedBy
                : existing.uploadedBy,
            uploadedByRole: existing.uploadedByRole,
          },
        });
      }
    } else {
      const body = await req.json();
      if (typeof body.title === "string") updateData.title = body.title.trim();
      if (typeof body.summaryData === "string") updateData.summaryData = body.summaryData.trim();
      if (typeof body.status === "string") updateData.status = body.status;
      if (typeof body.shareWithInvited === "boolean") {
        updateData.shareWithInvited = body.shareWithInvited;
      }
      if (
        body.accessScope === "OWNER_ONLY" ||
        body.accessScope === "OWNER_AND_PM" ||
        body.accessScope === "DISCIPLINE_SCOPED" ||
        body.accessScope === "ALL_PARTIES"
      ) {
        updateData.accessScope = body.accessScope;
        updateData.shareWithInvited =
          body.accessScope !== "OWNER_ONLY" && body.accessScope !== "OWNER_AND_PM";
      }
      if (typeof body.allowDownload === "boolean") {
        updateData.allowDownload = body.allowDownload;
      }
      if (typeof body.allowInterPartyForward === "boolean") {
        updateData.allowInterPartyForward = body.allowInterPartyForward;
      }
      if (Array.isArray(body.relevantCategories)) {
        const nextCats = body.relevantCategories.map(String);
        updateData.relevantCategories = JSON.stringify(nextCats);
        // Ensure any party removed by the Project Owner is also removed from autoRoutedTo
        try {
          const prevAuto = JSON.parse(existing.autoRoutedTo || "[]");
          if (Array.isArray(prevAuto) && prevAuto.length > 0) {
            const allowedSet = new Set(nextCats);
            updateData.autoRoutedTo = JSON.stringify(
              prevAuto.filter((c: unknown) => allowedSet.has(String(c)))
            );
          }
        } catch {
          // ignore malformed autoRoutedTo
        }
      }
      if (typeof body.fileName === "string") updateData.fileName = body.fileName;
      if (typeof body.uploadedBy === "string") updateData.uploadedBy = body.uploadedBy;
    }

    const document = await prisma.projectDocument.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ document });
  } catch (error) {
    console.error("PATCH /api/documents/[id] error:", error);
    return NextResponse.json({ error: "Failed to update document" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.projectDocument.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/documents/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete document" }, { status: 500 });
  }
}
