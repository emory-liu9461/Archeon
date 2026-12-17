import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { applyProposal, revertProposal } from "@/lib/stats-proposals-server";

/** PATCH { action: "apply", fields?: string[] } | { action: "dismiss" } | { action: "revert" } */
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const proposal = await prisma.statisticsUpdateProposal.findUnique({ where: { id } });
    if (!proposal) return NextResponse.json({ error: "Update not found" }, { status: 404 });
    const actor = typeof body.resolvedBy === "string" && body.resolvedBy.trim() ? body.resolvedBy.trim() : "Project Owner";

    if (body.action === "apply") {
      if (proposal.status !== "PENDING") {
        return NextResponse.json({ error: "This update was already resolved." }, { status: 409 });
      }
      const fields = Array.isArray(body.fields) ? body.fields.map(String) : undefined;
      const updated = await applyProposal(id, { fields, resolvedBy: actor });
      return NextResponse.json({ proposal: updated });
    }
    if (body.action === "dismiss") {
      if (proposal.status !== "PENDING") {
        return NextResponse.json({ error: "This update was already resolved." }, { status: 409 });
      }
      const updated = await prisma.statisticsUpdateProposal.update({
        where: { id },
        data: { status: "DISMISSED", resolvedBy: actor, resolvedAt: new Date() },
      });
      return NextResponse.json({ proposal: updated });
    }
    if (body.action === "revert") {
      if (proposal.status !== "APPLIED" && proposal.status !== "PARTIALLY_APPLIED") {
        return NextResponse.json({ error: "Only applied updates can be reverted." }, { status: 409 });
      }
      const updated = await revertProposal(id, actor);
      return NextResponse.json({ proposal: updated });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    console.error("PATCH stat-proposals error:", error);
    const message = error instanceof Error ? error.message : "Failed to update";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
