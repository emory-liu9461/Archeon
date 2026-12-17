import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { DOCUMENT_TYPE_MAP, type DocumentType } from "@/lib/information-exchange";
import { extractStatsFromText } from "@/lib/stats-extraction";
import { extractStatsFromUpload } from "@/lib/stats-extraction-server";
import { proposeStatisticsUpdate } from "@/lib/stats-proposals-server";

/** GET: statistics update proposals for the project (pending first, then recent history). */
export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const proposals = await prisma.statisticsUpdateProposal.findMany({
      where: { projectId: id },
      orderBy: { createdAt: "desc" },
      take: 60,
    });
    return NextResponse.json({ proposals });
  } catch (error) {
    console.error("GET stat-proposals error:", error);
    return NextResponse.json({ error: "Failed to load statistics updates" }, { status: 500 });
  }
}

/**
 * POST actions:
 *  - { action: "setAutoApply", value: boolean }
 *  - { action: "scanDocument", documentId }   re-read a Vault document for statistics
 *  - { action: "scanText", text, sourceParty?, sourceCategory? }   figures pasted from an email etc.
 */
export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id: projectId } = await context.params;
    const body = await req.json();
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    if (body.action === "setAutoApply") {
      const updated = await prisma.project.update({
        where: { id: projectId },
        data: { statsAutoApply: Boolean(body.value) },
      });
      return NextResponse.json({ statsAutoApply: updated.statsAutoApply });
    }

    if (body.action === "scanDocument") {
      const doc = await prisma.projectDocument.findFirst({
        where: { id: String(body.documentId || ""), projectId },
      });
      if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

      let buffer: Buffer | null = null;
      if (doc.fileUrl && doc.fileUrl.startsWith(`/uploads/${projectId}/`) && !doc.fileUrl.includes("..")) {
        try {
          buffer = await readFile(path.join(process.cwd(), "public", doc.fileUrl));
        } catch {
          buffer = null;
        }
      }
      const extracted = await extractStatsFromUpload({
        fileName: doc.fileName,
        buffer,
        notes: doc.summaryData,
        context: { docType: doc.docType, sourceCategory: doc.sourceCategory },
      });
      const label = DOCUMENT_TYPE_MAP[doc.docType as DocumentType]?.label ?? "Vault document";
      const proposal = await proposeStatisticsUpdate(projectId, extracted, {
        sourceType: "VAULT_SCAN",
        sourceLabel: `${doc.title || label}${doc.versionNumber > 1 ? ` (v${doc.versionNumber})` : ""}`,
        sourceParty: doc.uploadedBy || "Project Vault",
        sourceRole: doc.uploadedByRole,
        sourceCategory: doc.sourceCategory,
        sourceDocumentId: doc.id,
      });
      return NextResponse.json({
        proposal,
        foundFields: Object.keys(extracted).length,
        message: proposal
          ? undefined
          : Object.keys(extracted).length > 0
            ? "The figures in this document already match the project statistics."
            : "No statistics could be read from this document. Scanned PDFs and images can't be read; add the key figures to the document summary.",
      });
    }

    if (body.action === "scanText") {
      const text = String(body.text || "").slice(0, 50_000);
      if (!text.trim()) return NextResponse.json({ error: "Paste some text to scan." }, { status: 400 });
      const sourceCategory = body.sourceCategory ? String(body.sourceCategory) : null;
      const extracted = extractStatsFromText(text, { sourceCategory });
      const proposal = await proposeStatisticsUpdate(projectId, extracted, {
        sourceType: "VAULT_SCAN",
        sourceLabel: `Figures pasted from ${String(body.sourceParty || "a related party")}`,
        sourceParty: String(body.sourceParty || "Related party").slice(0, 120),
        sourceRole: "SERVICE_PROVIDER",
        sourceCategory,
      });
      return NextResponse.json({
        proposal,
        foundFields: Object.keys(extracted).length,
        message: proposal
          ? undefined
          : Object.keys(extracted).length > 0
            ? "These figures already match the project statistics."
            : "No recognizable statistics found. Use labels like “Loan amount: $34,000,000” or “GFA: 96,500 SF”.",
      });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    console.error("POST stat-proposals error:", error);
    return NextResponse.json({ error: "Failed to process statistics update" }, { status: 500 });
  }
}
