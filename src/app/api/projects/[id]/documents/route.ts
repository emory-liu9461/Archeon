import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { parseJsonArray } from "@/lib/constants";
import { DOCUMENT_TYPE_MAP, type DocumentType } from "@/lib/information-exchange";
import { parseProjectDocumentText, type ExtractedProjectStats } from "@/lib/document-parser";
import { extractStatsFromUpload } from "@/lib/stats-extraction-server";
import { proposeStatisticsUpdate } from "@/lib/stats-proposals-server";

/**
 * Reads statistics from an uploaded document and proposes them as project statistics updates.
 * The owner's own uploads are applied right away (logged and revertible); uploads from lenders,
 * consultants and the property manager wait for the owner's review unless auto-apply is on.
 */
async function proposeFromDocument(args: {
  projectId: string;
  documentId: string;
  title: string;
  docType: string;
  fileName: string | null;
  buffer: Buffer | null;
  summary: string;
  uploadedBy: string;
  uploadedByRole: string;
  sourceCategory: string | null;
}) {
  try {
    const extracted = await extractStatsFromUpload({
      fileName: args.fileName,
      buffer: args.buffer,
      notes: args.summary,
      context: { docType: args.docType, sourceCategory: args.sourceCategory },
    });
    return await proposeStatisticsUpdate(
      args.projectId,
      extracted,
      {
        sourceType: "DOCUMENT",
        sourceLabel: args.title,
        sourceParty: args.uploadedBy,
        sourceRole: args.uploadedByRole,
        sourceCategory: args.sourceCategory,
        sourceDocumentId: args.documentId,
      },
      { forceApply: args.uploadedByRole === "PROJECT_OWNER" }
    );
  } catch (err) {
    console.error("Statistics extraction failed:", err);
    return null;
  }
}
import {
  formatCategoryNames,
  getAutoRoutedCategories,
} from "@/lib/interparty-routing";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");

    let documents = await prisma.projectDocument.findMany({
      where: { projectId },
      include: {
        versions: { orderBy: { versionNumber: "desc" } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });

    if (category && category !== "ALL") {
      documents = documents.filter((doc) => {
        if (doc.accessScope === "OWNER_ONLY" || doc.accessScope === "OWNER_AND_PM") return false;
        if (doc.accessScope === "ALL_PARTIES") return true;
        return (
          parseJsonArray(doc.relevantCategories).includes(category) ||
          parseJsonArray(doc.autoRoutedTo).includes(category)
        );
      });
    }

    return NextResponse.json({ documents });
  } catch (error) {
    console.error("GET /api/projects/[id]/documents error:", error);
    return NextResponse.json({ error: "Failed to load project documents" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const contentType = req.headers.get("content-type") || "";

    let docType = "RENT_ROLL_T12";
    let title = "";
    let status = "PROVIDED";
    let summaryData = "";
    let relevantCategories: string[] = [];
    let shareWithInvited = true;
    let accessScope: string = project.defaultFileAccess || "DISCIPLINE_SCOPED";
    let allowDownload = true;
    let allowInterPartyForward = true;
    let uploadedBy = "Project Owner";
    let uploadedByRole = "PROJECT_OWNER";
    let sourceCategory: string | null = null;
    let sourceProviderId: string | null = null;
    let fileName: string | null = null;
    let fileUrl: string | null = null;
    let syncStats: ExtractedProjectStats | null = null;
    let firstFileBuffer: Buffer | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      docType = String(formData.get("docType") || "RENT_ROLL_T12");
      title = String(formData.get("title") || "");
      status = String(formData.get("status") || "PROVIDED");
      summaryData = String(formData.get("summaryData") || "");
      uploadedBy = String(formData.get("uploadedBy") || "Project Owner");
      uploadedByRole = String(formData.get("uploadedByRole") || "PROJECT_OWNER");
      sourceCategory = formData.get("sourceCategory")
        ? String(formData.get("sourceCategory"))
        : null;
      sourceProviderId = formData.get("sourceProviderId")
        ? String(formData.get("sourceProviderId"))
        : null;
      shareWithInvited = formData.get("shareWithInvited") !== "false";
      if (formData.get("accessScope")) {
        accessScope = String(formData.get("accessScope"));
      }
      if (formData.get("allowDownload") !== null) {
        allowDownload = formData.get("allowDownload") !== "false";
      }
      if (formData.get("allowInterPartyForward") !== null) {
        allowInterPartyForward = formData.get("allowInterPartyForward") !== "false";
      }

      const catsRaw = formData.get("relevantCategories");
      if (typeof catsRaw === "string" && catsRaw.trim()) {
        try {
          const parsed = JSON.parse(catsRaw);
          if (Array.isArray(parsed)) relevantCategories = parsed.map(String);
        } catch {
          relevantCategories = catsRaw.split(",").map((s) => s.trim()).filter(Boolean);
        }
      }

      const syncRaw = formData.get("syncStats");
      if (typeof syncRaw === "string" && syncRaw.trim()) {
        try {
          syncStats = JSON.parse(syncRaw) as ExtractedProjectStats;
        } catch {
          syncStats = null;
        }
      }

      let alwaysCreateNew = formData.get("alwaysCreateNew") === "true";
      const uploadedFiles: { fileName: string; fileUrl: string; buffer: Buffer }[] = [];
      const multiRaw = formData.getAll("files");
      const singleRaw = formData.get("file");
      const candidateFiles: File[] = [];
      for (const f of multiRaw) {
        if (f && f instanceof File && f.size > 0) candidateFiles.push(f);
      }
      if (candidateFiles.length === 0 && singleRaw && singleRaw instanceof File && singleRaw.size > 0) {
        candidateFiles.push(singleRaw);
      }

      if (candidateFiles.length > 0) {
        const uploadDir = path.join(process.cwd(), "public", "uploads", projectId);
        await mkdir(uploadDir, { recursive: true });
        for (let idx = 0; idx < candidateFiles.length; idx++) {
          const file = candidateFiles[idx];
          const bytes = await file.arrayBuffer();
          const buffer = Buffer.from(bytes);
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const uniqueName = `${Date.now()}-${idx}-${safeName}`;
          await writeFile(path.join(uploadDir, uniqueName), buffer);
          uploadedFiles.push({
            fileName: file.name,
            fileUrl: `/uploads/${projectId}/${uniqueName}`,
            buffer,
          });

          if (idx === 0 && /\.(csv|tsv|txt|json)$/i.test(file.name)) {
            const parsedStats = parseProjectDocumentText(file.name, buffer.toString("utf-8"));
            if (!summaryData.trim() && parsedStats.generatedSummary) {
              summaryData = parsedStats.generatedSummary;
            }
          }
        }
        firstFileBuffer = uploadedFiles[0]?.buffer ?? null;
        fileName = uploadedFiles[0]?.fileName ?? null;
        fileUrl = uploadedFiles[0]?.fileUrl ?? null;
      }

      // If multiple files were uploaded at once into the same category, store each as its own versioned document entry
      if (uploadedFiles.length > 1) {
        const catalogDefaultMulti = DOCUMENT_TYPE_MAP[docType as DocumentType];
        const baseTitle = title.trim() || catalogDefaultMulti?.label || "Project Information Package";
        const baseCats =
          relevantCategories.length > 0
            ? relevantCategories
            : catalogDefaultMulti?.relevantCategories ?? ["LENDER", "LEGAL_COUNSEL"];
        const canAutoRouteMulti =
          status !== "REQUESTED" &&
          project.autoRouteDeliverables &&
          shareWithInvited &&
          accessScope !== "OWNER_ONLY" &&
          accessScope !== "OWNER_AND_PM";
        const autoRoutedMulti = canAutoRouteMulti
          ? getAutoRoutedCategories(docType, sourceCategory)
          : [];
        const mergedMulti = Array.from(new Set([...baseCats, ...autoRoutedMulti]));
        const effectiveSummary =
          summaryData.trim() || `Uploaded ${uploadedFiles.length} files to ${baseTitle}.`;

        const createdDocs = [];
        for (const uf of uploadedFiles) {
          const cleanFileLabel = uf.fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
          const itemTitle = `${baseTitle} — ${cleanFileLabel}`;
          const created = await prisma.projectDocument.create({
            data: {
              projectId,
              docType,
              title: itemTitle,
              status: "VERIFIED",
              summaryData: effectiveSummary,
              fileName: uf.fileName,
              fileUrl: uf.fileUrl,
              relevantCategories: JSON.stringify(mergedMulti),
              shareWithInvited,
              accessScope,
              allowDownload,
              allowInterPartyForward,
              uploadedBy,
              uploadedByRole,
              sourceCategory,
              autoRoutedTo: JSON.stringify(autoRoutedMulti),
              versionNumber: 1,
              latestChangeNote: "Initial upload (v1)",
              versions: {
                create: {
                  versionNumber: 1,
                  fileName: uf.fileName,
                  fileUrl: uf.fileUrl,
                  summaryData: effectiveSummary,
                  changeNote: "Initial upload (v1)",
                  uploadedBy,
                  uploadedByRole,
                },
              },
            },
            include: { versions: { orderBy: { versionNumber: "desc" } } },
          });
          createdDocs.push(created);
          await proposeFromDocument({
            projectId,
            documentId: created.id,
            title: itemTitle,
            docType,
            fileName: uf.fileName,
            buffer: uf.buffer,
            summary: summaryData,
            uploadedBy,
            uploadedByRole,
            sourceCategory,
          });
        }

        await prisma.dealNote.create({
          data: {
            projectId,
            authorName: uploadedBy,
            authorRole: uploadedByRole === "PROPERTY_MANAGER" ? "PROPERTY_MANAGER" : "SPONSOR",
            content: `Uploaded ${createdDocs.length} files to ${
              catalogDefaultMulti?.shortLabel ?? docType
            }: ${uploadedFiles.map((f) => f.fileName).join(", ")}.`,
          },
        });

        return NextResponse.json(
          { document: createdDocs[0], documents: createdDocs, count: createdDocs.length },
          { status: 201 }
        );
      }

      // Attach alwaysCreateNew on single-file path too
      if (alwaysCreateNew) {
        (req as unknown as { __alwaysCreateNew?: boolean }).__alwaysCreateNew = true;
      }
    } else {
      const body = await req.json();
      docType = String(body.docType || "RENT_ROLL_T12");
      title = String(body.title || "");
      status = String(body.status || "PROVIDED");
      summaryData = String(body.summaryData || "");
      uploadedBy = String(body.uploadedBy || "Project Owner");
      uploadedByRole = String(body.uploadedByRole || "PROJECT_OWNER");
      sourceCategory = body.sourceCategory ? String(body.sourceCategory) : null;
      sourceProviderId = body.sourceProviderId ? String(body.sourceProviderId) : null;
      shareWithInvited = body.shareWithInvited !== false;
      if (typeof body.accessScope === "string") accessScope = body.accessScope;
      if (typeof body.allowDownload === "boolean") allowDownload = body.allowDownload;
      if (typeof body.allowInterPartyForward === "boolean") {
        allowInterPartyForward = body.allowInterPartyForward;
      }
      fileName = body.fileName ? String(body.fileName) : null;
      fileUrl = body.fileUrl ? String(body.fileUrl) : null;
      if (Array.isArray(body.relevantCategories)) {
        relevantCategories = body.relevantCategories.map(String);
      }
      if (body.syncStats && typeof body.syncStats === "object") {
        syncStats = body.syncStats as ExtractedProjectStats;
      }
      if (body.alwaysCreateNew === true) {
        (req as unknown as { __alwaysCreateNew?: boolean }).__alwaysCreateNew = true;
      }
    }

    if (uploadedByRole === "PROPERTY_MANAGER" && !project.allowPmUploads) {
      return NextResponse.json(
        { error: "The Property Owner has currently disabled Property Manager uploads for this asset." },
        { status: 403 }
      );
    }

    const catalogDefault = DOCUMENT_TYPE_MAP[docType as DocumentType];
    if (!title.trim()) {
      title = catalogDefault?.label ?? "Project Information Package";
    }
    if (relevantCategories.length === 0) {
      relevantCategories = catalogDefault?.relevantCategories ?? ["LENDER", "LEGAL_COUNSEL"];
    }
    if (!summaryData.trim()) {
      return NextResponse.json(
        { error: "Please provide key summary details or upload a readable rent roll / spec file." },
        { status: 400 }
      );
    }

    // Compute automatic inter-party deliverable routing if enabled by Owner & file is shareable
    const canAutoRoute =
      status !== "REQUESTED" &&
      project.autoRouteDeliverables &&
      shareWithInvited &&
      accessScope !== "OWNER_ONLY" &&
      accessScope !== "OWNER_AND_PM";

    const autoRoutedCategories = canAutoRoute
      ? getAutoRoutedCategories(docType, sourceCategory)
      : [];

    const mergedCategories = Array.from(new Set([...relevantCategories, ...autoRoutedCategories]));

    const forceNew = Boolean((req as unknown as { __alwaysCreateNew?: boolean }).__alwaysCreateNew);

    // Fulfill existing REQUESTED placeholder in place only if not explicitly creating a new entry
    const existingRequested =
      !forceNew && status !== "REQUESTED"
        ? await prisma.projectDocument.findFirst({
            where: { projectId, docType, status: "REQUESTED" },
          })
        : null;

    const document = existingRequested
      ? await prisma.projectDocument.update({
          where: { id: existingRequested.id },
          data: {
            title: title.trim(),
            status,
            summaryData: summaryData.trim(),
            fileName: fileName ?? existingRequested.fileName,
            fileUrl: fileUrl ?? existingRequested.fileUrl,
            relevantCategories: JSON.stringify(mergedCategories),
            shareWithInvited,
            accessScope,
            allowDownload,
            allowInterPartyForward,
            uploadedBy,
            uploadedByRole,
            sourceCategory,
            autoRoutedTo: JSON.stringify(autoRoutedCategories),
            versionNumber: 1,
            latestChangeNote: "Initial upload (v1)",
          },
        })
      : await prisma.projectDocument.create({
          data: {
            projectId,
            docType,
            title: title.trim(),
            status,
            summaryData: summaryData.trim(),
            fileName,
            fileUrl,
            relevantCategories: JSON.stringify(mergedCategories),
            shareWithInvited,
            accessScope,
            allowDownload,
            allowInterPartyForward,
            uploadedBy,
            uploadedByRole,
            sourceCategory,
            autoRoutedTo: JSON.stringify(autoRoutedCategories),
            versionNumber: 1,
            latestChangeNote: status !== "REQUESTED" ? "Initial upload (v1)" : null,
          },
        });

    // Record v1 snapshot in DocumentVersion when actual content is provided
    if (status !== "REQUESTED") {
      await prisma.documentVersion.upsert({
        where: {
          documentId_versionNumber: {
            documentId: document.id,
            versionNumber: 1,
          },
        },
        update: {
          fileName: document.fileName,
          fileUrl: document.fileUrl,
          summaryData: document.summaryData,
          uploadedBy,
          uploadedByRole,
        },
        create: {
          documentId: document.id,
          versionNumber: 1,
          fileName: document.fileName,
          fileUrl: document.fileUrl,
          summaryData: document.summaryData,
          changeNote: "Initial upload (v1)",
          uploadedBy,
          uploadedByRole,
        },
      });
    }

    // If auto-routed to downstream parties (e.g. Planner -> Lender & Architect; QS/ESA/Appraisal -> Lender), log an InterPartyRequest handoff!
    if (autoRoutedCategories.length > 0) {
      const primaryTargetCategory = autoRoutedCategories[0];
      await prisma.interPartyRequest.create({
        data: {
          projectId,
          requestType: "DELIVERABLE_HANDOFF",
          fromRole: uploadedByRole,
          fromCategory: sourceCategory || (uploadedByRole === "PROPERTY_MANAGER" ? "PROPERTY_MANAGER" : null),
          fromName: uploadedBy,
          fromProviderId: sourceProviderId,
          toRole: "SERVICE_PROVIDER",
          toCategory: primaryTargetCategory,
          toName: `${formatCategoryNames(autoRoutedCategories)}`,
          subject: `Auto-Routed: ${document.title}`,
          details: `${document.summaryData}`,
          requestedDocType: docType,
          status: "FULFILLED",
          linkedDocumentId: document.id,
          autoRoutedCategories: JSON.stringify(autoRoutedCategories),
        },
      });
    }

    // Sync verified statistics onto the Project record if provided / extracted
    let updatedProjectStats = false;
    if (syncStats && status !== "REQUESTED") {
      const projectUpdate: Record<string, unknown> = {};
      if (syncStats.squareFeet && syncStats.squareFeet > 0) {
        projectUpdate.squareFeet = Math.round(syncStats.squareFeet);
      }
      if (syncStats.lotAreaSqFt && syncStats.lotAreaSqFt > 0) {
        projectUpdate.lotAreaSqFt = Math.round(syncStats.lotAreaSqFt);
      }
      if (syncStats.storeys && syncStats.storeys > 0) {
        projectUpdate.storeys = Math.round(syncStats.storeys);
      }
      if (syncStats.units && syncStats.units > 0) {
        projectUpdate.units = Math.round(syncStats.units);
      }
      if (syncStats.inPlaceNoi && syncStats.inPlaceNoi > 0) {
        projectUpdate.inPlaceNoi = syncStats.inPlaceNoi;
      }
      if (syncStats.occupancyPct !== undefined && syncStats.occupancyPct >= 0) {
        projectUpdate.occupancyPct = syncStats.occupancyPct;
      }
      if (syncStats.waltYears !== undefined && syncStats.waltYears >= 0) {
        projectUpdate.waltYears = syncStats.waltYears;
      }
      if (syncStats.zoningCode && syncStats.zoningCode.trim()) {
        projectUpdate.zoningCode = syncStats.zoningCode.trim();
      }
      if (Object.keys(projectUpdate).length > 0) {
        projectUpdate.statsVerifiedFromDocs = true;
        await prisma.project.update({
          where: { id: projectId },
          data: projectUpdate,
        });
        updatedProjectStats = true;
      }
    }

    // Read statistics from the document (term sheet, drawings, cost report, bills, rent roll...)
    const statsProposal =
      status !== "REQUESTED"
        ? await proposeFromDocument({
            projectId,
            documentId: document.id,
            title: document.title,
            docType,
            fileName: document.fileName,
            buffer: firstFileBuffer,
            summary: document.summaryData,
            uploadedBy,
            uploadedByRole,
            sourceCategory,
          })
        : null;

    const routedSuffix =
      autoRoutedCategories.length > 0
        ? ` Auto-routed to ${formatCategoryNames(autoRoutedCategories)}.`
        : "";

    await prisma.dealNote.create({
      data: {
        projectId,
        authorName: uploadedBy,
        authorRole:
          uploadedByRole === "PROPERTY_MANAGER"
            ? "PROPERTY_MANAGER"
            : uploadedByRole === "SERVICE_PROVIDER" || status === "REQUESTED"
              ? "PROVIDER"
              : "SPONSOR",
        content:
          status === "REQUESTED"
            ? `Requested information package: ${document.title}.`
            : `Published "${document.title}" to Portfolio Vault${
                updatedProjectStats ? " and synced verified statistics" : ""
              }.${routedSuffix}`,
      },
    });

    return NextResponse.json(
      {
        document,
        updatedProjectStats: updatedProjectStats || statsProposal?.status === "APPLIED",
        statsProposal,
        autoRoutedCategories,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/projects/[id]/documents error:", error);
    return NextResponse.json({ error: "Failed to save project document" }, { status: 500 });
  }
}
