import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { parseJsonArray } from "@/lib/constants";
import { DOCUMENT_TYPE_MAP, type DocumentType } from "@/lib/information-exchange";
import { parseProjectDocumentText, type ExtractedProjectStats } from "@/lib/document-parser";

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
      documents = documents.filter((doc) =>
        parseJsonArray(doc.relevantCategories).includes(category)
      );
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
    const contentType = req.headers.get("content-type") || "";

    let docType = "RENT_ROLL_T12";
    let title = "";
    let status = "PROVIDED";
    let summaryData = "";
    let relevantCategories: string[] = [];
    let shareWithInvited = true;
    let uploadedBy = "Project Owner";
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
      shareWithInvited = formData.get("shareWithInvited") !== "false";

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

        // Auto-parse text-based files if summaryData or syncStats wasn't explicitly filled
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
      shareWithInvited = body.shareWithInvited !== false;
      fileName = body.fileName ? String(body.fileName) : null;
      fileUrl = body.fileUrl ? String(body.fileUrl) : null;
      if (Array.isArray(body.relevantCategories)) {
        relevantCategories = body.relevantCategories.map(String);
      }
      if (body.syncStats && typeof body.syncStats === "object") {
        syncStats = body.syncStats as ExtractedProjectStats;
      }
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

    // If owner is providing/verifying a docType that currently has a REQUESTED placeholder, fulfill it in place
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
            relevantCategories: JSON.stringify(relevantCategories),
            shareWithInvited,
            uploadedBy,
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
            relevantCategories: JSON.stringify(relevantCategories),
            shareWithInvited,
            uploadedBy,
          },
        });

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

    await prisma.dealNote.create({
      data: {
        projectId,
        authorName: uploadedBy,
        authorRole: status === "REQUESTED" ? "PROVIDER" : "SPONSOR",
        content:
          status === "REQUESTED"
            ? `Requested information package: ${document.title}.`
            : `Published "${document.title}" to Deal Data Room${
                updatedProjectStats ? " and synced verified project statistics" : ""
              }${shareWithInvited ? " (shared with relevant service providers)" : ""}.`,
      },
    });

    return NextResponse.json({ document, updatedProjectStats }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/documents error:", error);
    return NextResponse.json({ error: "Failed to save project document" }, { status: 500 });
  }
}
