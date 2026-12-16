import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const createAccessRequestSchema = z.object({
  providerId: z.string().nullable().optional(),
  requesterName: z.string().min(2),
  requesterFirm: z.string().min(2),
  requesterRole: z.string().nullable().optional(),
  requesterEmail: z.string().email().nullable().optional(),
  message: z.string().max(1000).nullable().optional(),
  ndaAccepted: z.boolean().default(true),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const accessRequests = await prisma.projectAccessRequest.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ accessRequests });
  } catch (error) {
    console.error("GET /api/projects/[id]/access-requests error:", error);
    return NextResponse.json(
      { error: "Failed to load information requests" },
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
    const json = await req.json();
    const parsed = createAccessRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide your name and firm to request project information." },
        { status: 400 }
      );
    }

    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const currentUser = await getCurrentUser();
    const resolvedProviderId = parsed.data.providerId ?? currentUser?.providerId ?? null;

    // Avoid duplicate pending/approved requests for the same provider
    if (resolvedProviderId) {
      const existing = await prisma.projectAccessRequest.findFirst({
        where: {
          projectId,
          providerId: resolvedProviderId,
          status: { in: ["PENDING", "APPROVED"] },
        },
      });
      if (existing) {
        return NextResponse.json({ accessRequest: existing, alreadyExists: true });
      }
    }

    const accessRequest = await prisma.projectAccessRequest.create({
      data: {
        projectId,
        providerId: resolvedProviderId,
        requesterName: parsed.data.requesterName.trim(),
        requesterFirm: parsed.data.requesterFirm.trim(),
        requesterRole: parsed.data.requesterRole ?? currentUser?.providerCategory ?? null,
        requesterEmail: parsed.data.requesterEmail ?? currentUser?.email ?? null,
        message: parsed.data.message?.trim() || null,
        ndaAccepted: parsed.data.ndaAccepted,
        status: "PENDING",
        grantedLevel:
          project.infoRequestUnlockLevel === "FULL_DATA" ? "FULL_DATA" : "INFO_APPROVED",
      },
    });

    await prisma.dealNote.create({
      data: {
        projectId,
        authorName: `${accessRequest.requesterName} (${accessRequest.requesterFirm})`,
        authorRole: "PROVIDER",
        content: `Submitted an information access request${
          accessRequest.ndaAccepted ? " with confidentiality acknowledgment" : ""
        }.${accessRequest.message ? ` Note: "${accessRequest.message}"` : ""}`,
      },
    });

    return NextResponse.json({ accessRequest }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/access-requests error:", error);
    return NextResponse.json(
      { error: "Failed to submit information request" },
      { status: 500 }
    );
  }
}
