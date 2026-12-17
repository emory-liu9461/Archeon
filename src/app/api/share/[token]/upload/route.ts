import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { extractStatsFromUpload } from "@/lib/stats-extraction-server";
import { proposeStatisticsUpdate } from "@/lib/stats-proposals-server";
import { DOCUMENT_TYPE_MAP, type DocumentType } from "@/lib/information-exchange";
import {
  formatCategoryNames,
  getAutoRoutedCategories,
  getPrimaryDeliverableForCategory,
} from "@/lib/interparty-routing";
import type { ExternalPackageRequestedItem } from "@/components/project/types";

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const pkg = await prisma.externalSharePackage.findUnique({
      where: { token },
      include: { project: true },
    });

    if (!pkg) {
      return NextResponse.json({ error: "Share package not found" }, { status: 404 });
    }
    if (pkg.status === "REVOKED") {
      return NextResponse.json({ error: "This package link has been revoked." }, { status: 410 });
    }
    if (!pkg.allowExternalUploads) {
      return NextResponse.json(
        { error: "Uploads are disabled on this package link." },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const requestedItemId = formData.get("requestedItemId")
      ? String(formData.get("requestedItemId"))
      : null;
    const titleInput = String(formData.get("title") || "").trim();
    const summaryInput = String(formData.get("summaryData") || "").trim();
    const uploaderNameInput = String(formData.get("uploaderName") || "").trim();
    const primaryDeliv = getPrimaryDeliverableForCategory(pkg.recipientRole);
    const docTypeInput = String(formData.get("docType") || primaryDeliv.docType);
    const docType = (
      DOCUMENT_TYPE_MAP[docTypeInput as DocumentType] ? docTypeInput : primaryDeliv.docType
    ) as DocumentType;

    let fileName: string | null = null;
    let fileUrl: string | null = null;
    let fileBuffer: Buffer | null = null;
    const file = formData.get("file");
    if (file && file instanceof File && file.size > 0) {
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      fileBuffer = buffer;
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const uniqueName = `${Date.now()}-${safeName}`;
      const uploadDir = path.join(process.cwd(), "public", "uploads", pkg.projectId);
      await mkdir(uploadDir, { recursive: true });
      await writeFile(path.join(uploadDir, uniqueName), buffer);
      fileName = file.name;
      fileUrl = `/uploads/${pkg.projectId}/${uniqueName}`;
    }

    if (!fileName && !summaryInput) {
      return NextResponse.json(
        { error: "Please attach a file or enter key deliverable details." },
        { status: 400 }
      );
    }

    const catalogDefault = DOCUMENT_TYPE_MAP[docType];
    const autoRoutedCategories = pkg.project.autoRouteDeliverables
      ? getAutoRoutedCategories(docType, pkg.recipientRole)
      : [];
    const relevantCategories = Array.from(
      new Set([
        pkg.recipientRole,
        ...(catalogDefault?.relevantCategories ?? []),
        ...autoRoutedCategories,
      ])
    );

    const uploaderAttribution = uploaderNameInput
      ? `${uploaderNameInput} — ${pkg.recipientFirm} (External Link)`
      : `${pkg.recipientName ? `${pkg.recipientName} — ` : ""}${pkg.recipientFirm} (External Link)`;

    const createdDoc = await prisma.projectDocument.create({
      data: {
        projectId: pkg.projectId,
        docType,
        title: titleInput || catalogDefault?.label || `${pkg.recipientFirm} Deliverable`,
        status: fileName ? "VERIFIED" : "PROVIDED",
        summaryData:
          summaryInput ||
          `Uploaded by ${pkg.recipientFirm} via Archeon External Package link.`,
        fileName,
        fileUrl,
        relevantCategories: JSON.stringify(relevantCategories),
        shareWithInvited: true,
        accessScope: pkg.project.defaultFileAccess || "DISCIPLINE_SCOPED",
        allowDownload: true,
        allowInterPartyForward: true,
        uploadedBy: uploaderAttribution,
        uploadedByRole: "SERVICE_PROVIDER",
        sourceCategory: pkg.recipientRole,
        autoRoutedTo: JSON.stringify(autoRoutedCategories),
      },
    });

    // Off-platform lender / consultant deliverables can carry updated statistics: queue for owner review
    try {
      const extracted = await extractStatsFromUpload({
        fileName,
        buffer: fileBuffer,
        notes: summaryInput || null,
        context: { docType, sourceCategory: pkg.recipientRole },
      });
      await proposeStatisticsUpdate(pkg.projectId, extracted, {
        sourceType: "EXTERNAL_UPLOAD",
        sourceLabel: createdDoc.title,
        sourceParty: uploaderAttribution,
        sourceRole: "EXTERNAL",
        sourceCategory: pkg.recipientRole,
        sourceDocumentId: createdDoc.id,
      });
    } catch (err) {
      console.error("Statistics extraction failed:", err);
    }

    // Update matching requested item on the package, if any
    let items: ExternalPackageRequestedItem[] = [];
    try {
      const parsed = JSON.parse(pkg.requestedItems);
      if (Array.isArray(parsed)) items = parsed;
    } catch {
      items = [];
    }

    if (requestedItemId) {
      items = items.map((it) =>
        it.id === requestedItemId
          ? {
              ...it,
              status: "UPLOADED",
              fulfilledDocId: createdDoc.id,
              fileName: fileName ?? it.fileName ?? null,
              uploadedAt: new Date().toISOString(),
            }
          : it
      );
    }

    const totalRequested = items.length;
    const uploadedRequested = items.filter((i) => i.status === "UPLOADED").length;
    const nextStatus =
      totalRequested > 0 && uploadedRequested >= totalRequested
        ? "COMPLETED"
        : uploadedRequested > 0
          ? "PARTIAL"
          : "VIEWED";

    await prisma.externalSharePackage.update({
      where: { id: pkg.id },
      data: {
        requestedItems: JSON.stringify(items),
        status: nextStatus,
        viewedAt: pkg.viewedAt ?? new Date(),
      },
    });

    // Log into InterPartyRequest activity trail so owner & downstream teams are notified
    await prisma.interPartyRequest.create({
      data: {
        projectId: pkg.projectId,
        requestType: "DELIVERABLE_HANDOFF",
        fromRole: "SERVICE_PROVIDER",
        fromCategory: pkg.recipientRole,
        fromName: `${pkg.recipientFirm} (Off-Platform)`,
        toRole: "PROJECT_OWNER",
        toCategory: autoRoutedCategories[0] ?? null,
        toName:
          autoRoutedCategories.length > 0
            ? `Owner & ${formatCategoryNames(autoRoutedCategories)}`
            : pkg.project.sponsorName,
        subject: `External Upload Received: ${createdDoc.title}`,
        details: `${uploaderAttribution} uploaded "${createdDoc.title}" directly into your Project Vault.${
          autoRoutedCategories.length > 0
            ? ` Available to ${formatCategoryNames(autoRoutedCategories)} per Owner permissions.`
            : ""
        }`,
        linkedDocumentId: createdDoc.id,
        autoRoutedCategories: JSON.stringify(autoRoutedCategories),
        status: "FULFILLED",
      },
    });

    return NextResponse.json(
      { document: createdDoc, requestedItems: items, packageStatus: nextStatus },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/share/[token]/upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload file to Project Vault" },
      { status: 500 }
    );
  }
}
