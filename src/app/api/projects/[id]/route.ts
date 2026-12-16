import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { scoreProviderForRequirement } from "@/lib/matching";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        requirements: {
          orderBy: { createdAt: "asc" },
          include: {
            invitations: {
              include: { provider: true },
              orderBy: { createdAt: "desc" },
            },
            bids: {
              include: { provider: true },
              orderBy: { createdAt: "desc" },
            },
          },
        },
        milestones: {
          orderBy: { dueDate: "asc" },
        },
        notes: {
          orderBy: { createdAt: "desc" },
        },
        documents: {
          orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const allProviders = await prisma.provider.findMany();

    const matchesByRequirement: Record<
      string,
      ReturnType<typeof scoreProviderForRequirement>[]
    > = {};

    for (const reqItem of project.requirements) {
      const invitedIds = new Set(reqItem.invitations.map((inv) => inv.providerId));
      const bidIds = new Set(reqItem.bids.map((b) => b.providerId));

      const scored = allProviders
        .map((provider) =>
          scoreProviderForRequirement(provider, project, reqItem, {
            alreadyInvited: invitedIds.has(provider.id),
            hasBid: bidIds.has(provider.id),
          })
        )
        .filter((m): m is NonNullable<typeof m> => m !== null)
        .sort((a, b) => b.score - a.score);

      matchesByRequirement[reqItem.id] = scored;
    }

    return NextResponse.json({ project, matchesByRequirement });
  } catch (error) {
    console.error("GET /api/projects/[id] error:", error);
    return NextResponse.json({ error: "Failed to fetch project details" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const updated = await prisma.project.update({
      where: { id },
      data: {
        ...(body.status ? { status: String(body.status) } : {}),
        ...(body.targetCloseDate ? { targetCloseDate: new Date(body.targetCloseDate) } : {}),
        ...(body.description ? { description: String(body.description) } : {}),
      },
    });

    return NextResponse.json({ project: updated });
  } catch (error) {
    console.error("PATCH /api/projects/[id] error:", error);
    return NextResponse.json({ error: "Failed to update project" }, { status: 500 });
  }
}
