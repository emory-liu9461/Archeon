import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const requestItemSchema = z.object({
  title: z.string().min(2),
  notes: z.string().optional(),
  requesterName: z.string().optional(),
});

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

    if (!pkg || pkg.status === "REVOKED") {
      return NextResponse.json(
        { error: "Package link is not active." },
        { status: 404 }
      );
    }

    const json = await req.json();
    const parsed = requestItemSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter the document name you are requesting." },
        { status: 400 }
      );
    }

    const { title, notes, requesterName } = parsed.data;
    const docType =
      pkg.recipientRole === "LENDER" ||
      pkg.recipientRole === "MORTGAGE_BROKER" ||
      pkg.recipientRole === "EQUITY_RAISER"
        ? "OWNER_SPONSOR_INFO"
        : pkg.recipientRole === "LEGAL_COUNSEL"
          ? "CORPORATE_ENTITY"
          : "SITE_PLANS_SURVEY";

    const doc = await prisma.projectDocument.create({
      data: {
        projectId: pkg.projectId,
        docType,
        title: title.trim(),
        status: "REQUESTED",
        summaryData:
          notes?.trim() ||
          `Requested by off-platform consultant ${pkg.recipientFirm}${
            requesterName ? ` (${requesterName.trim()})` : ""
          } via External Package link.`,
        relevantCategories: JSON.stringify([pkg.recipientRole]),
        shareWithInvited: true,
        accessScope: "DISCIPLINE_SCOPED",
        uploadedBy: `Requested by ${pkg.recipientFirm} (External)`,
        uploadedByRole: "PROJECT_OWNER",
      },
    });

    await prisma.interPartyRequest.create({
      data: {
        projectId: pkg.projectId,
        requestType: "DOC_REQUEST",
        fromRole: "SERVICE_PROVIDER",
        fromCategory: pkg.recipientRole,
        fromName: `${pkg.recipientFirm} (Off-Platform)`,
        toRole: "PROJECT_OWNER",
        toName: pkg.project.sponsorName,
        subject: `External Request: ${title.trim()}`,
        details:
          notes?.trim() ||
          `${pkg.recipientFirm} requested "${title.trim()}" via their External Package link.`,
        linkedDocumentId: doc.id,
        status: "OPEN",
      },
    });

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (error) {
    console.error("POST /api/share/[token]/request-item error:", error);
    return NextResponse.json(
      { error: "Failed to send document request to Project Owner" },
      { status: 500 }
    );
  }
}
