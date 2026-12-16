import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const updateData: Record<string, unknown> = {};
    if (
      body.status === "OPEN" ||
      body.status === "IN_PROGRESS" ||
      body.status === "FULFILLED" ||
      body.status === "ROUTED_VIA_OWNER"
    ) {
      updateData.status = body.status;
    }
    if (typeof body.responseNote === "string") {
      updateData.responseNote = body.responseNote.trim();
    }
    if (typeof body.linkedDocumentId === "string") {
      updateData.linkedDocumentId = body.linkedDocumentId;
    }

    const updated = await prisma.interPartyRequest.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ request: updated });
  } catch (error) {
    console.error("PATCH /api/interparty/[id] error:", error);
    return NextResponse.json({ error: "Failed to update inter-party request" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.interPartyRequest.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/interparty/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete inter-party request" }, { status: 500 });
  }
}
