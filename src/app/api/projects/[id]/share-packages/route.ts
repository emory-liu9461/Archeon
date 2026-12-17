import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { SERVICE_CATEGORIES, type ServiceCategory } from "@/lib/constants";

const createPackageSchema = z.object({
  requirementId: z.string().nullable().optional(),
  recipientRole: z.string().min(2),
  recipientFirm: z.string().min(2),
  recipientName: z.string().optional(),
  recipientEmail: z.string().email(),
  packageTitle: z.string().min(2),
  message: z.string().optional(),
  sharedDocumentIds: z.array(z.string()).default([]),
  requestedItems: z
    .array(
      z.object({
        id: z.string().optional(),
        title: z.string().min(2),
        docType: z.string().optional(),
        notes: z.string().optional(),
      })
    )
    .default([]),
  allowExternalUploads: z.boolean().default(true),
  includeGuarantors: z.boolean().default(false),
  expiresInDays: z.coerce.number().int().min(1).max(365).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const packages = await prisma.externalSharePackage.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ packages });
  } catch (error) {
    console.error("GET /api/projects/[id]/share-packages error:", error);
    return NextResponse.json(
      { error: "Failed to load external share packages" },
      { status: 500 }
    );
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

    const json = await req.json();
    const parsed = createPackageSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter recipient firm, valid email, and package title." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const normalizedItems = d.requestedItems
      .map((item, idx) => ({
        id: item.id || `req-${Date.now()}-${idx}`,
        title: item.title.trim(),
        docType: item.docType || undefined,
        notes: item.notes?.trim() || undefined,
        status: "PENDING" as const,
        fulfilledDocId: null,
        fileName: null,
        uploadedAt: null,
      }))
      .filter((i) => i.title.length > 0);

    const expiresAt = d.expiresInDays
      ? new Date(Date.now() + d.expiresInDays * 24 * 60 * 60 * 1000)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const pkg = await prisma.externalSharePackage.create({
      data: {
        projectId,
        requirementId: d.requirementId || null,
        recipientRole: d.recipientRole,
        recipientFirm: d.recipientFirm.trim(),
        recipientName: d.recipientName?.trim() || null,
        recipientEmail: d.recipientEmail.trim(),
        packageTitle: d.packageTitle.trim(),
        message: d.message?.trim() || null,
        sharedDocumentIds: JSON.stringify(Array.from(new Set(d.sharedDocumentIds))),
        requestedItems: JSON.stringify(normalizedItems),
        allowExternalUploads: d.allowExternalUploads,
        includeGuarantors: d.includeGuarantors,
        status: "SENT",
        expiresAt,
      },
    });

    // If linked to an unassigned consultant requirement, record the external firm so the owner's consultant roster stays in sync
    if (d.requirementId) {
      const reqRecord = await prisma.serviceRequirement.findUnique({
        where: { id: d.requirementId },
      });
      if (reqRecord && !reqRecord.assignedFirmName && !reqRecord.awardedBidId) {
        await prisma.serviceRequirement.update({
          where: { id: d.requirementId },
          data: {
            assignedFirmName: d.recipientFirm.trim(),
            assignedContactName: d.recipientName?.trim() || null,
            assignedContactEmail: d.recipientEmail.trim(),
            consultantProgress:
              reqRecord.consultantProgress === "NOT_STARTED"
                ? "IN_PROGRESS"
                : reqRecord.consultantProgress,
          },
        });
      }
    }

    const roleLabel =
      SERVICE_CATEGORIES[d.recipientRole as ServiceCategory]?.shortLabel ??
      d.recipientRole;

    // Log in Inter-Party activity trail for full audit visibility
    await prisma.interPartyRequest.create({
      data: {
        projectId,
        requestType: "DOC_REQUEST",
        fromRole: "PROJECT_OWNER",
        fromName: project.sponsorContact || project.sponsorName,
        toRole: "SERVICE_PROVIDER",
        toCategory: d.recipientRole,
        toName: `${d.recipientFirm.trim()} (Off-Platform ${roleLabel})`,
        subject: `External Package Sent: ${d.packageTitle.trim()}`,
        details: `Shared ${d.sharedDocumentIds.length} Vault file(s) and requested ${normalizedItems.length} deliverable(s) via secure link sent to ${d.recipientEmail.trim()}.`,
        status: normalizedItems.length > 0 ? "OPEN" : "FULFILLED",
      },
    });

    return NextResponse.json({ package: pkg }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/share-packages error:", error);
    return NextResponse.json(
      { error: "Failed to create external share package" },
      { status: 500 }
    );
  }
}
