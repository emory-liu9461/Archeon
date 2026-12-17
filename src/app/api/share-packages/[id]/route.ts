import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const patchPackageSchema = z.object({
  status: z.enum(["SENT", "VIEWED", "PARTIAL", "COMPLETED", "REVOKED"]).optional(),
  sharedDocumentIds: z.array(z.string()).optional(),
  allowExternalUploads: z.boolean().optional(),
  includeGuarantors: z.boolean().optional(),
  message: z.string().nullable().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const json = await req.json();
    const parsed = patchPackageSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid package update" }, { status: 400 });
    }

    const d = parsed.data;
    const data: Record<string, unknown> = {};
    if (d.status !== undefined) data.status = d.status;
    if (d.sharedDocumentIds !== undefined) {
      data.sharedDocumentIds = JSON.stringify(Array.from(new Set(d.sharedDocumentIds)));
    }
    if (d.allowExternalUploads !== undefined) {
      data.allowExternalUploads = d.allowExternalUploads;
    }
    if (d.includeGuarantors !== undefined) {
      data.includeGuarantors = d.includeGuarantors;
    }
    if (d.message !== undefined) {
      data.message = d.message?.trim() || null;
    }

    const pkg = await prisma.externalSharePackage.update({
      where: { id },
      data,
    });

    return NextResponse.json({ package: pkg });
  } catch (error) {
    console.error("PATCH /api/share-packages/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update external share package" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.externalSharePackage.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/share-packages/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete external share package" },
      { status: 500 }
    );
  }
}
