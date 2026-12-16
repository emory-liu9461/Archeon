import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const updateAccessRequestSchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "DECLINED"]),
  grantedLevel: z.enum(["INFO_APPROVED", "FULL_DATA"]).optional(),
  ownerNote: z.string().max(500).nullable().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const json = await req.json();
    const parsed = updateAccessRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid access request decision payload" },
        { status: 400 }
      );
    }

    const existing = await prisma.projectAccessRequest.findUnique({
      where: { id },
      include: { project: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Access request not found" }, { status: 404 });
    }

    const updated = await prisma.projectAccessRequest.update({
      where: { id },
      data: {
        status: parsed.data.status,
        ...(parsed.data.grantedLevel ? { grantedLevel: parsed.data.grantedLevel } : {}),
        ...(parsed.data.ownerNote !== undefined
          ? { ownerNote: parsed.data.ownerNote?.trim() || null }
          : {}),
      },
    });

    const levelLabel =
      updated.grantedLevel === "FULL_DATA"
        ? "full project data"
        : "project name, address, owner & summary stats";

    await prisma.dealNote.create({
      data: {
        projectId: existing.projectId,
        authorName: existing.project.sponsorContact,
        authorRole: "SPONSOR",
        content:
          updated.status === "APPROVED"
            ? `Approved information access request for ${existing.requesterFirm} (${existing.requesterName}) — unlocked ${levelLabel}.`
            : updated.status === "DECLINED"
              ? `Declined information access request from ${existing.requesterFirm}.`
              : `Re-opened information access request for ${existing.requesterFirm}.`,
      },
    });

    return NextResponse.json({ accessRequest: updated });
  } catch (error) {
    console.error("PATCH /api/access-requests/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update access request" },
      { status: 500 }
    );
  }
}
