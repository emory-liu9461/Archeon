import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { parseJsonArray } from "@/lib/constants";
import { DOCUMENT_TYPE_MAP, type DocumentType } from "@/lib/information-exchange";
import { parseProjectDocumentText, type ExtractedProjectStats } from "@/lib/document-parser";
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

      const file = formData.get("file");
      if (file && file instanceof File && file.size > 0) {
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const uniqueName = `${Date.now()}-${safeName}`;
        const uploadDir = path.join(process.cwd(), "public", "uploads", projectId);
        await mkdir(uploadDir, { recursive: true });
        await writeFile(path.join(uploadDir, uniqueName), buffer);
        fileName = file.name;
        fileUrl = `/uploads/${projectId}/${uniqueName}`;

        if (/\.(csv|tsv|txt|json)$/i.test(file.name)) {
          const parsedStats = parseProjectDocumentText(file.name, buffer.toString("utf-8"));
          if (!summaryData.trim() && parsedStats.generatedSummary) {
            summaryData = parsedStats.generatedSummary;
          }
          if (!syncStats && Object.keys(parsedStats).length > 0) {
            syncStats = parsedStats;
          }
        }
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

    // Fulfill existing REQUESTED placeholder in place when matching docType is uploaded
    const existingRequested =
      status !== "REQUESTED"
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
          },
        });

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
      { document, updatedProjectStats, autoRoutedCategories },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/projects/[id]/documents error:", error);
    return NextResponse.json({ error: "Failed to save project document" }, { status: 500 });
  }
}
