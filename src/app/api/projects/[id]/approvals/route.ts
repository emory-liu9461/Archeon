import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const action = String(body.action || "approve_document");

    const project = await prisma.project.findUnique({
      where: { id },
      select: { id: true, sponsorContact: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // 1. MULTI-PARTY DOCUMENT APPROVAL / SIGN-OFF AUDIT TRAIL
    if (action === "approve_document") {
      const documentId = String(body.documentId || "");
      const doc = await prisma.projectDocument.findFirst({
        where: { id: documentId, projectId: project.id },
      });
      if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

      const approverName = String(body.approverName || project.sponsorContact).trim();
      const approverRole = String(body.approverRole || "PROJECT_OWNER");
      const decision =
        body.decision === "CHANGES_REQUESTED" ? "CHANGES_REQUESTED" : "APPROVED";
      const notes = body.notes ? String(body.notes).trim() : null;

      const approval = await prisma.documentApproval.create({
        data: {
          projectId: project.id,
          documentId: doc.id,
          versionNumber: doc.versionNumber,
          approverName,
          approverRole,
          decision,
          notes,
        },
      });

      if (decision === "APPROVED" && doc.status !== "VERIFIED") {
        await prisma.projectDocument.update({
          where: { id: doc.id },
          data: { status: "VERIFIED" },
        });
      }

      await prisma.dealNote.create({
        data: {
          projectId: project.id,
          authorName: approverName,
          authorRole:
            approverRole === "DEVELOPMENT_MANAGER"
              ? "DEVELOPMENT_MANAGER"
              : approverRole === "PROPERTY_MANAGER"
                ? "PROPERTY_MANAGER"
                : approverRole === "SERVICE_PROVIDER"
                  ? "PROVIDER"
                  : "SPONSOR",
          content: `${decision === "APPROVED" ? "Approved & signed off" : "Requested changes on"} "${doc.title}" (v${doc.versionNumber})${notes ? `: ${notes}` : ""}.`,
        },
      });

      return NextResponse.json({ approval }, { status: 201 });
    }

    // 2. AUTOMATED FOLLOW-UP REMINDER
    if (action === "send_reminder") {
      const targetParty = String(body.targetParty || "Related Party").trim();
      const subject = String(body.subject || "Pending Deliverable").trim();
      const senderName = String(body.senderName || project.sponsorContact).trim();

      const note = await prisma.dealNote.create({
        data: {
          projectId: project.id,
          authorName: senderName,
          authorRole: "SPONSOR",
          content: `Sent automated follow-up reminder to ${targetParty} regarding "${subject}".`,
        },
      });

      return NextResponse.json({ reminded: true, note }, { status: 201 });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    console.error("POST /api/projects/[id]/approvals error:", error);
    return NextResponse.json({ error: "Approval action failed" }, { status: 500 });
  }
}
