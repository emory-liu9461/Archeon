import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { extractStatsFromUpload } from "@/lib/stats-extraction-server";
import { proposeStatisticsUpdate } from "@/lib/stats-proposals-server";

/**
 * POST /api/documents/[id]/versions
 * - multipart/form-data: Upload a new version (v2, v3, ...) of an existing document while preserving full history.
 * - application/json { restoreVersionId }: Restore a prior version non-destructively as the new latest version.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: documentId } = await context.params;
    const existing = await prisma.projectDocument.findUnique({
      where: { id: documentId },
      include: {
        versions: { orderBy: { versionNumber: "desc" } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // Backfill v1 snapshot if this document existed prior to version control
    if (existing.versions.length === 0) {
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

    const latestVersionNum = Math.max(
      existing.versionNumber || 1,
      existing.versions[0]?.versionNumber ?? 1
    );
    const nextVersionNumber = latestVersionNum + 1;

    const contentType = req.headers.get("content-type") || "";

    // Case A: Restore an earlier version non-destructively as a new version
    if (contentType.includes("application/json")) {
      const body = await req.json();
      const restoreVersionId = body.restoreVersionId ? String(body.restoreVersionId) : null;
      if (!restoreVersionId) {
        return NextResponse.json(
          { error: "Missing restoreVersionId" },
          { status: 400 }
        );
      }

      const targetVersion = await prisma.documentVersion.findFirst({
        where: { id: restoreVersionId, documentId: existing.id },
      });
      if (!targetVersion) {
        return NextResponse.json({ error: "Version not found" }, { status: 404 });
      }

      const restoredBy = body.uploadedBy ? String(body.uploadedBy) : existing.uploadedBy || "Project Owner";
      const changeNote = `Restored from v${targetVersion.versionNumber}${
        targetVersion.fileName ? ` (${targetVersion.fileName})` : ""
      }`;

      await prisma.documentVersion.create({
        data: {
          documentId: existing.id,
          versionNumber: nextVersionNumber,
          fileName: targetVersion.fileName,
          fileUrl: targetVersion.fileUrl,
          summaryData: targetVersion.summaryData,
          changeNote,
          uploadedBy: restoredBy,
          uploadedByRole: targetVersion.uploadedByRole,
        },
      });

      const updated = await prisma.projectDocument.update({
        where: { id: existing.id },
        data: {
          versionNumber: nextVersionNumber,
          fileName: targetVersion.fileName,
          fileUrl: targetVersion.fileUrl,
          summaryData: targetVersion.summaryData,
          latestChangeNote: changeNote,
          uploadedBy: restoredBy,
          status: targetVersion.fileName ? "VERIFIED" : "PROVIDED",
        },
        include: {
          versions: { orderBy: { versionNumber: "desc" } },
        },
      });

      await prisma.dealNote.create({
        data: {
          projectId: existing.projectId,
          authorName: restoredBy,
          authorRole: "SPONSOR",
          content: `Restored "${existing.title}" to v${nextVersionNumber} (from v${targetVersion.versionNumber}).`,
        },
      });

      return NextResponse.json({ document: updated }, { status: 201 });
    }

    // Case B: Upload a new file / revision via multipart/form-data
    const formData = await req.formData();
    const changeNote = String(formData.get("changeNote") || "").trim();
    const summaryInput = String(formData.get("summaryData") || "").trim();
    const uploadedBy = String(formData.get("uploadedBy") || existing.uploadedBy || "Project Owner");
    const uploadedByRole = String(
      formData.get("uploadedByRole") || existing.uploadedByRole || "PROJECT_OWNER"
    );

    let fileName: string | null = existing.fileName;
    let fileUrl: string | null = existing.fileUrl;
    const file = formData.get("file");
    let attachedNewFile = false;
    let newFileBuffer: Buffer | null = null;
    if (file && file instanceof File && file.size > 0) {
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      newFileBuffer = buffer;
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const uniqueName = `${Date.now()}-v${nextVersionNumber}-${safeName}`;
      const uploadDir = path.join(process.cwd(), "public", "uploads", existing.projectId);
      await mkdir(uploadDir, { recursive: true });
      await writeFile(path.join(uploadDir, uniqueName), buffer);
      fileName = file.name;
      fileUrl = `/uploads/${existing.projectId}/${uniqueName}`;
      attachedNewFile = true;
    }

    if (!attachedNewFile && !summaryInput && !changeNote) {
      return NextResponse.json(
        { error: "Please attach a new file or provide an updated summary / change note." },
        { status: 400 }
      );
    }

    const nextSummary = summaryInput || existing.summaryData;
    const effectiveNote =
      changeNote ||
      (attachedNewFile ? `Uploaded revised file (${fileName})` : `Updated summary (v${nextVersionNumber})`);

    await prisma.documentVersion.create({
      data: {
        documentId: existing.id,
        versionNumber: nextVersionNumber,
        fileName,
        fileUrl,
        summaryData: nextSummary,
        changeNote: effectiveNote,
        uploadedBy,
        uploadedByRole,
      },
    });

    const updated = await prisma.projectDocument.update({
      where: { id: existing.id },
      data: {
        versionNumber: nextVersionNumber,
        fileName,
        fileUrl,
        summaryData: nextSummary,
        latestChangeNote: effectiveNote,
        uploadedBy,
        status: attachedNewFile ? "VERIFIED" : existing.status === "REQUESTED" ? "PROVIDED" : existing.status,
      },
      include: {
        versions: { orderBy: { versionNumber: "desc" } },
      },
    });

    await prisma.dealNote.create({
      data: {
        projectId: existing.projectId,
        authorName: uploadedBy,
        authorRole:
          uploadedByRole === "SERVICE_PROVIDER"
            ? "PROVIDER"
            : uploadedByRole === "PROPERTY_MANAGER"
              ? "PROPERTY_MANAGER"
              : "SPONSOR",
        content: `Uploaded v${nextVersionNumber} of "${existing.title}": ${effectiveNote}.`,
      },
    });

    // A revised drawing / term sheet / report may carry updated figures: propose them
    let statsProposal = null;
    if (attachedNewFile || summaryInput) {
      try {
        const sourceCategory = formData.get("sourceCategory")
          ? String(formData.get("sourceCategory"))
          : existing.sourceCategory;
        const extracted = await extractStatsFromUpload({
          fileName: attachedNewFile ? fileName : null,
          buffer: newFileBuffer,
          notes: summaryInput || null,
          context: { docType: existing.docType, sourceCategory },
        });
        statsProposal = await proposeStatisticsUpdate(
          existing.projectId,
          extracted,
          {
            sourceType: "DOCUMENT_VERSION",
            sourceLabel: `${existing.title} (v${nextVersionNumber})`,
            sourceParty: uploadedBy,
            sourceRole: uploadedByRole,
            sourceCategory,
            sourceDocumentId: existing.id,
          },
          { forceApply: uploadedByRole === "PROJECT_OWNER" }
        );
      } catch (err) {
        console.error("Statistics extraction failed:", err);
      }
    }

    return NextResponse.json({ document: updated, statsProposal }, { status: 201 });
  } catch (error) {
    console.error("POST /api/documents/[id]/versions error:", error);
    return NextResponse.json(
      { error: "Failed to save new document version" },
      { status: 500 }
    );
  }
}
