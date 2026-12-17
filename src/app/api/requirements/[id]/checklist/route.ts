import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  DOCUMENT_TYPE_MAP,
  isServiceProviderUploadDoc,
  parseProviderRequestedChecklist,
  type DocumentType,
  type ProviderChecklistCustomItem,
  type ProviderRequestedChecklist,
} from "@/lib/information-exchange";

const checklistSchema = z.object({
  providerId: z.string().optional(),
  sentByFirm: z.string().min(2),
  sentByContact: z.string().optional(),
  neededDocTypes: z.array(z.string()).default([]),
  notNeededDocTypes: z.array(z.string()).default([]),
  customItems: z
    .array(
      z.object({
        id: z.string().optional(),
        title: z.string().min(2),
        notes: z.string().optional(),
        owner: z.enum(["PROJECT_OWNER", "SERVICE_PROVIDER"]).default("PROJECT_OWNER"),
        docId: z.string().nullable().optional(),
      })
    )
    .default([]),
  note: z.string().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: requirementId } = await context.params;
    const json = await req.json();
    const parsed = checklistSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid required-items checklist payload" },
        { status: 400 }
      );
    }

    const requirement = await prisma.serviceRequirement.findUnique({
      where: { id: requirementId },
      include: {
        project: {
          include: { documents: true },
        },
      },
    });

    if (!requirement) {
      return NextResponse.json({ error: "Requirement not found" }, { status: 404 });
    }

    const {
      providerId,
      sentByFirm,
      sentByContact,
      neededDocTypes: rawNeeded,
      notNeededDocTypes: rawNotNeeded,
      customItems: rawCustomItems,
      note,
    } = parsed.data;

    const neededDocTypes = Array.from(
      new Set(
        rawNeeded.filter((dt): dt is DocumentType =>
          Boolean(DOCUMENT_TYPE_MAP[dt as DocumentType])
        )
      )
    );

    const neededSet = new Set<string>(neededDocTypes);
    const notNeededDocTypes = Array.from(
      new Set(
        rawNotNeeded.filter(
          (dt): dt is DocumentType =>
            !neededSet.has(dt) && Boolean(DOCUMENT_TYPE_MAP[dt as DocumentType])
        )
      )
    );

    const existingDocs = requirement.project.documents;
    const prevChecklist = parseProviderRequestedChecklist(
      requirement.providerRequestedChecklist
    );

    // 1. Ensure a REQUESTED ProjectDocument placeholder exists for each missing Owner-uploaded neededDocType
    let missingOwnerCount = 0;
    for (const dt of neededDocTypes) {
      const existing = existingDocs.find((d) => d.docType === dt);
      if (existing && (existing.status === "PROVIDED" || existing.status === "VERIFIED")) {
        continue;
      }

      if (!isServiceProviderUploadDoc(dt)) {
        missingOwnerCount += 1;
      }

      if (!existing) {
        const meta = DOCUMENT_TYPE_MAP[dt];
        const isProviderDoc = isServiceProviderUploadDoc(dt);
        await prisma.projectDocument.create({
          data: {
            projectId: requirement.projectId,
            docType: dt,
            title: meta?.label ?? dt,
            status: "REQUESTED",
            summaryData: note?.trim()
              ? `Requested by ${sentByFirm}: ${note.trim()}`
              : `Requested by ${sentByFirm}${sentByContact ? ` (${sentByContact})` : ""} for ${requirement.title}.`,
            relevantCategories: JSON.stringify(
              Array.from(
                new Set([requirement.category, ...(meta?.relevantCategories ?? [])])
              )
            ),
            shareWithInvited: true,
            accessScope: "DISCIPLINE_SCOPED",
            uploadedBy: `Requested by ${sentByFirm}`,
            uploadedByRole: isProviderDoc ? "SERVICE_PROVIDER" : "PROJECT_OWNER",
          },
        });
      }
    }

    // 2. Sync custom items: reuse existing docId if present, else create a REQUESTED document for Owner custom items
    const resolvedCustomItems: ProviderChecklistCustomItem[] = [];
    const prevCustomById = new Map(
      (prevChecklist?.customItems ?? []).map((c) => [c.id, c])
    );

    for (let idx = 0; idx < rawCustomItems.length; idx++) {
      const ci = rawCustomItems[idx];
      const cleanedTitle = ci.title.trim();
      if (!cleanedTitle) continue;

      const itemId = ci.id || `custom-${Date.now()}-${idx}`;
      const existingLinkedDoc =
        (ci.docId && existingDocs.find((d) => d.id === ci.docId)) ||
        (prevCustomById.get(itemId)?.docId &&
          existingDocs.find((d) => d.id === prevCustomById.get(itemId)!.docId)) ||
        existingDocs.find(
          (d) => d.title.toLowerCase() === cleanedTitle.toLowerCase()
        );

      let docId = existingLinkedDoc?.id ?? null;

      if (!existingLinkedDoc && ci.owner === "PROJECT_OWNER") {
        const fallbackDocType: DocumentType =
          requirement.category === "LENDER" ||
          requirement.category === "MORTGAGE_BROKER" ||
          requirement.category === "EQUITY_RAISER"
            ? "OWNER_SPONSOR_INFO"
            : requirement.category === "LEGAL_COUNSEL" ||
                requirement.category === "TITLE_ESCROW"
              ? "CORPORATE_ENTITY"
              : "SITE_PLANS_SURVEY";

        const created = await prisma.projectDocument.create({
          data: {
            projectId: requirement.projectId,
            docType: fallbackDocType,
            title: cleanedTitle,
            status: "REQUESTED",
            summaryData:
              ci.notes?.trim() ||
              `Requested by ${sentByFirm}${sentByContact ? ` (${sentByContact})` : ""} for ${requirement.title}.`,
            relevantCategories: JSON.stringify([requirement.category]),
            shareWithInvited: true,
            accessScope: "DISCIPLINE_SCOPED",
            uploadedBy: `Requested by ${sentByFirm}`,
            uploadedByRole: "PROJECT_OWNER",
          },
        });
        docId = created.id;
        missingOwnerCount += 1;
      } else if (
        existingLinkedDoc &&
        existingLinkedDoc.status === "REQUESTED" &&
        ci.owner === "PROJECT_OWNER"
      ) {
        missingOwnerCount += 1;
      }

      resolvedCustomItems.push({
        id: itemId,
        title: cleanedTitle,
        notes: ci.notes?.trim() || undefined,
        owner: ci.owner,
        docId,
      });
    }

    const checklist: ProviderRequestedChecklist = {
      neededDocTypes,
      notNeededDocTypes,
      customItems: resolvedCustomItems,
      note: note?.trim() || undefined,
      sentByFirm: sentByFirm.trim(),
      sentByContact: sentByContact?.trim() || undefined,
      sentAt: new Date().toISOString(),
    };

    const nextProgress =
      requirement.consultantProgress === "COMPLETED"
        ? "COMPLETED"
        : missingOwnerCount > 0
          ? "WAITING_ON_INPUTS"
          : requirement.consultantProgress === "NOT_STARTED"
            ? "IN_PROGRESS"
            : requirement.consultantProgress;

    const updatedRequirement = await prisma.serviceRequirement.update({
      where: { id: requirementId },
      data: {
        providerRequestedChecklist: JSON.stringify(checklist),
        consultantProgress: nextProgress,
        ...(note?.trim() ? { neededInputsNote: note.trim() } : {}),
      },
    });

    // Log a summary request in the project's Connected Parties / Activity log
    const neededLabels = [
      ...neededDocTypes.map((dt) => DOCUMENT_TYPE_MAP[dt]?.shortLabel ?? dt),
      ...resolvedCustomItems.map((c) => c.title),
    ];
    const notNeededLabels = notNeededDocTypes.map(
      (dt) => DOCUMENT_TYPE_MAP[dt]?.shortLabel ?? dt
    );

    const detailLines = [
      `Needed (${neededLabels.length}): ${neededLabels.join(", ") || "None"}`,
      ...(notNeededLabels.length > 0
        ? [`Not needed (${notNeededLabels.length}): ${notNeededLabels.join(", ")}`]
        : []),
      ...(note?.trim() ? [`Note: ${note.trim()}`] : []),
    ];

    await prisma.interPartyRequest.create({
      data: {
        projectId: requirement.projectId,
        requestType: "DOC_REQUEST",
        fromRole: "SERVICE_PROVIDER",
        fromCategory: requirement.category,
        fromName: sentByFirm.trim(),
        fromProviderId: providerId ?? null,
        toRole: "PROJECT_OWNER",
        toCategory: null,
        toName: requirement.project.sponsorName,
        subject: `Required Items Checklist (${neededLabels.length} needed${
          notNeededLabels.length > 0 ? `, ${notNeededLabels.length} not needed` : ""
        })`,
        details: detailLines.join(" · "),
        status: missingOwnerCount > 0 ? "OPEN" : "FULFILLED",
      },
    });

    return NextResponse.json({
      requirement: updatedRequirement,
      checklist,
      missingOwnerCount,
    });
  } catch (error) {
    console.error("POST /api/requirements/[id]/checklist error:", error);
    return NextResponse.json(
      { error: "Failed to save required items checklist" },
      { status: 500 }
    );
  }
}
