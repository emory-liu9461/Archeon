import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const noteSchema = z.object({
  authorName: z.string().min(2),
  authorRole: z.enum(["SPONSOR", "PROVIDER", "SYSTEM"]).default("SPONSOR"),
  content: z.string().min(2),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const json = await req.json();
    const parsed = noteSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid note" }, { status: 400 });
    }

    const note = await prisma.dealNote.create({
      data: {
        projectId,
        authorName: parsed.data.authorName,
        authorRole: parsed.data.authorRole,
        content: parsed.data.content,
      },
    });

    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/notes error:", error);
    return NextResponse.json({ error: "Failed to add deal note" }, { status: 500 });
  }
}
