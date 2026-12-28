import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const action = String(body.action || "");

    const project = await prisma.project.findUnique({
      where: { id },
      include: { portfolioRecords: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // 1. CREATE CAPEX / TENANT IMPROVEMENT PROJECT
    if (action === "create_capex") {
      const title = String(body.title || "").trim();
      if (!title) return NextResponse.json({ error: "Title is required" }, { status: 400 });
      const quotedAmount = body.quotedAmount ? Number(body.quotedAmount) : null;
      const actualAmount = body.actualAmount ? Number(body.actualAmount) : null;
      const baseForHoldback = actualAmount ?? quotedAmount ?? 0;
      const holdbackAmount =
        body.holdbackAmount !== undefined && body.holdbackAmount !== ""
          ? Number(body.holdbackAmount)
          : baseForHoldback > 0
            ? Math.round(baseForHoldback * 0.1 * 100) / 100
            : null;

      const capex = await prisma.capexProject.create({
        data: {
          projectId: project.id,
          kind: body.kind === "TENANT_IMPROVEMENT" ? "TENANT_IMPROVEMENT" : "CAPEX",
          title,
          tenantOrArea: body.tenantOrArea ? String(body.tenantOrArea).trim() : null,
          contractorName: body.contractorName ? String(body.contractorName).trim() : null,
          quotedAmount,
          actualAmount,
          holdbackAmount,
          permitRequired: Boolean(body.permitRequired),
          permitStatus: body.permitRequired ? String(body.permitStatus || "APPLIED") : "NOT_REQUIRED",
          status: String(body.status || "QUOTING"),
          targetDate: body.targetDate ? new Date(body.targetDate) : null,
          notes: body.notes ? String(body.notes).trim() : null,
        },
      });
      return NextResponse.json({ capex }, { status: 201 });
    }

    // 2. UPDATE CAPEX / TI STATUS
    if (action === "update_capex") {
      const capexId = String(body.capexId || "");
      const existing = await prisma.capexProject.findFirst({
        where: { id: capexId, projectId: project.id },
      });
      if (!existing) return NextResponse.json({ error: "CapEx item not found" }, { status: 404 });

      const capex = await prisma.capexProject.update({
        where: { id: existing.id },
        data: {
          ...(body.status ? { status: String(body.status) } : {}),
          ...(body.permitStatus ? { permitStatus: String(body.permitStatus) } : {}),
          ...(body.actualAmount !== undefined && body.actualAmount !== ""
            ? { actualAmount: Number(body.actualAmount) }
            : {}),
        },
      });
      return NextResponse.json({ capex });
    }

    // 3. UPDATE LEASE / OPERATING BILL METADATA (recoveryType, optionNoticeDays, escalationPct)
    if (action === "update_record_meta") {
      const recordId = String(body.recordId || "");
      const existing = await prisma.portfolioRecord.findFirst({
        where: { id: recordId, projectId: project.id },
      });
      if (!existing) return NextResponse.json({ error: "Record not found" }, { status: 404 });

      const updated = await prisma.portfolioRecord.update({
        where: { id: existing.id },
        data: {
          ...(body.recoveryType !== undefined ? { recoveryType: body.recoveryType || null } : {}),
          ...(body.optionNoticeDays !== undefined
            ? { optionNoticeDays: body.optionNoticeDays ? Number(body.optionNoticeDays) : null }
            : {}),
          ...(body.escalationPct !== undefined
            ? { escalationPct: body.escalationPct !== "" ? Number(body.escalationPct) : null }
            : {}),
          ...(body.status ? { status: String(body.status) } : {}),
        },
      });
      return NextResponse.json({ record: updated });
    }

    // 4. SYNC LEASES & OPERATING BILLS TO PROJECT STATISTICS (In-Place NOI, OpEx, WALT)
    if (action === "sync_to_statistics") {
      const leases = project.portfolioRecords.filter((r) => r.recordType === "LEASE");
      const bills = project.portfolioRecords.filter((r) => r.recordType === "OPERATING_BILL");

      const annualRent = leases.reduce(
        (s, l) => s + (l.amountAnnual ?? (l.amountMonthly ? l.amountMonthly * 12 : 0)),
        0
      );
      const totalOpEx = bills.reduce(
        (s, b) => s + (b.amountAnnual ?? (b.amountMonthly ? b.amountMonthly * 12 : 0)),
        0
      );
      const recoverableOpEx = bills
        .filter((b) => b.recoveryType !== "NON_RECOVERABLE")
        .reduce((s, b) => s + (b.amountAnnual ?? (b.amountMonthly ? b.amountMonthly * 12 : 0)), 0);

      // Compute weighted average lease term (WALT) by annual rent
      const now = Date.now();
      let weightedYears = 0;
      let totalWeight = 0;
      for (const l of leases) {
        if (!l.endDate) continue;
        const yrs = Math.max(0, (l.endDate.getTime() - now) / (365.25 * 24 * 60 * 60 * 1000));
        const w = l.amountAnnual ?? (l.amountMonthly ? l.amountMonthly * 12 : 1);
        weightedYears += yrs * w;
        totalWeight += w;
      }
      const waltYears = totalWeight > 0 ? Math.round((weightedYears / totalWeight) * 10) / 10 : null;
      const nonRecoverable = totalOpEx - recoverableOpEx;
      const syncedNoi = annualRent > 0 ? Math.max(0, annualRent - nonRecoverable) : null;

      await prisma.project.update({
        where: { id: project.id },
        data: {
          ...(annualRent > 0 ? { projectedGrossIncome: annualRent + recoverableOpEx } : {}),
          ...(totalOpEx > 0 ? { projectedOperatingExpenses: totalOpEx } : {}),
          ...(syncedNoi !== null ? { inPlaceNoi: syncedNoi } : {}),
          ...(waltYears !== null ? { waltYears } : {}),
          statsVerifiedFromDocs: true,
        },
      });

      await prisma.dealNote.create({
        data: {
          projectId: project.id,
          authorName: String(body.actorName || project.propertyManagerContact || project.sponsorContact),
          authorRole: body.actorRole === "PROPERTY_MANAGER" ? "PROPERTY_MANAGER" : "SPONSOR",
          content: `Synced ${leases.length} lease(s) & ${bills.length} operating bill(s) to Project Statistics (Annual Rent CA$${Math.round(annualRent).toLocaleString("en-CA")}, OpEx CA$${Math.round(totalOpEx).toLocaleString("en-CA")}, Recoverable CAM/Tax CA$${Math.round(recoverableOpEx).toLocaleString("en-CA")}${waltYears !== null ? `, WALT ${waltYears} yrs` : ""}).`,
        },
      });

      return NextResponse.json({
        synced: true,
        annualRent,
        totalOpEx,
        recoverableOpEx,
        syncedNoi,
        waltYears,
      });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    console.error("POST /api/projects/[id]/property-ops error:", error);
    return NextResponse.json({ error: "Property operations request failed" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const capexId = searchParams.get("capexId");
    if (!capexId) return NextResponse.json({ error: "capexId is required" }, { status: 400 });

    await prisma.capexProject.deleteMany({ where: { id: capexId, projectId: id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/projects/[id]/property-ops error:", error);
    return NextResponse.json({ error: "Failed to delete CapEx project" }, { status: 500 });
  }
}
