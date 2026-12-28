import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseStatisticsDetail } from "@/lib/project-statistics-detail";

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
      include: {
        documents: { select: { id: true, status: true } },
        developmentWorkItems: { select: { id: true, phase: true, status: true } },
        constructionDraws: { select: { drawNumber: true } },
        changeOrders: { select: { id: true } },
        rfiSubmittals: { select: { id: true } },
      },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // 1. PHASE-GATE SIGN-OFF
    if (action === "phase_gate_signoff") {
      const fromPhase = String(body.fromPhase || project.developmentPhase);
      const toPhase = String(body.toPhase || "");
      const signedByName = String(body.signedByName || project.sponsorContact).trim();
      const signedByRole = String(body.signedByRole || "PROJECT_OWNER");
      const lenderCoSign = body.lenderCoSign ? String(body.lenderCoSign).trim() : null;
      const notes = body.notes ? String(body.notes).trim() : null;

      if (!toPhase) {
        return NextResponse.json({ error: "Target phase is required" }, { status: 400 });
      }

      const approvedItemCnt = project.developmentWorkItems.filter(
        (i) => i.phase === fromPhase && i.status === "APPROVED"
      ).length;
      const snapshotDocCount = project.documents.filter((d) => d.status !== "REQUESTED").length;

      const [signOff] = await prisma.$transaction([
        prisma.phaseGateSignOff.create({
          data: {
            projectId: project.id,
            fromPhase,
            toPhase,
            signedByName,
            signedByRole,
            lenderCoSign,
            snapshotDocCount,
            approvedItemCnt,
            notes,
          },
        }),
        prisma.project.update({
          where: { id: project.id },
          data: { developmentPhase: toPhase },
        }),
        prisma.dealNote.create({
          data: {
            projectId: project.id,
            authorName: signedByName,
            authorRole: signedByRole === "DEVELOPMENT_MANAGER" ? "DEVELOPMENT_MANAGER" : "SPONSOR",
            content: `Phase-Gate Sign-Off: Advanced ${fromPhase.replace(/_/g, " ")} → ${toPhase.replace(/_/g, " ")} (${approvedItemCnt} deliverables approved, ${snapshotDocCount} Vault docs locked)${lenderCoSign ? ` · Lender co-sign: ${lenderCoSign}` : ""}.`,
          },
        }),
      ]);

      return NextResponse.json({ signOff }, { status: 201 });
    }

    // 2. CREATE CONSTRUCTION DRAW (with 10% Canadian statutory holdback)
    if (action === "create_draw") {
      const grossClaimAmount = Number(body.grossClaimAmount || 0);
      if (!Number.isFinite(grossClaimAmount) || grossClaimAmount <= 0) {
        return NextResponse.json({ error: "Valid gross claim amount is required" }, { status: 400 });
      }
      const holdbackPct = Number.isFinite(Number(body.holdbackPct)) ? Number(body.holdbackPct) : 10;
      const holdbackAmount = Math.round(grossClaimAmount * (holdbackPct / 100) * 100) / 100;
      const netAdvanceAmount = Math.round((grossClaimAmount - holdbackAmount) * 100) / 100;
      const nextNum =
        project.constructionDraws.reduce((m, d) => Math.max(m, d.drawNumber), 0) + 1;

      const draw = await prisma.constructionDraw.create({
        data: {
          projectId: project.id,
          drawNumber: nextNum,
          title: String(body.title || `Progress Draw #${nextNum}`).trim(),
          periodLabel: String(body.periodLabel || new Date().toLocaleDateString("en-CA", { month: "short", year: "numeric" })),
          grossClaimAmount,
          holdbackPct,
          holdbackAmount,
          netAdvanceAmount,
          costToComplete: body.costToComplete ? Number(body.costToComplete) : null,
          status: String(body.status || "DRAFT"),
          pqsCertifier: body.pqsCertifier ? String(body.pqsCertifier).trim() : null,
          gcInvoiceRef: body.gcInvoiceRef ? String(body.gcInvoiceRef).trim() : null,
          titleSubSearchRef: body.titleSubSearchRef ? String(body.titleSubSearchRef).trim() : null,
          linkedDocumentIds: JSON.stringify(Array.isArray(body.linkedDocumentIds) ? body.linkedDocumentIds : []),
          notes: body.notes ? String(body.notes).trim() : null,
        },
      });

      return NextResponse.json({ draw }, { status: 201 });
    }

    // 3. UPDATE DRAW STATUS OR SEND TO EXTERNAL LENDER
    if (action === "update_draw") {
      const drawId = String(body.drawId || "");
      const existing = await prisma.constructionDraw.findFirst({
        where: { id: drawId, projectId: project.id },
      });
      if (!existing) return NextResponse.json({ error: "Draw not found" }, { status: 404 });

      const status = String(body.status || existing.status);
      let externalShareToken = existing.externalShareToken;

      if (body.sendExternalLender && body.recipientEmail && body.recipientFirm) {
        const pkg = await prisma.externalSharePackage.create({
          data: {
            projectId: project.id,
            recipientRole: "LENDER",
            recipientFirm: String(body.recipientFirm).trim(),
            recipientName: body.recipientName ? String(body.recipientName).trim() : null,
            recipientEmail: String(body.recipientEmail).trim(),
            packageTitle: `Construction Draw #${existing.drawNumber} — ${existing.title} (${existing.periodLabel})`,
            message: `Progress Draw #${existing.drawNumber} package: Gross claim CA$${existing.grossClaimAmount.toLocaleString("en-CA")}, Statutory holdback (${existing.holdbackPct}%) CA$${existing.holdbackAmount.toLocaleString("en-CA")}, Net Advance CA$${existing.netAdvanceAmount.toLocaleString("en-CA")}.`,
            sharedDocumentIds: existing.linkedDocumentIds,
            requestedItems: JSON.stringify([
              { id: `draw-adv-${existing.drawNumber}`, title: "Lender Funding Confirmation / Wire Notice", status: "PENDING" },
            ]),
            allowExternalUploads: true,
          },
        });
        externalShareToken = pkg.token;
      }

      const draw = await prisma.constructionDraw.update({
        where: { id: existing.id },
        data: {
          status: body.sendExternalLender ? "SUBMITTED_TO_LENDER" : status,
          externalShareToken,
          submittedAt:
            status === "SUBMITTED_TO_LENDER" || body.sendExternalLender
              ? existing.submittedAt ?? new Date()
              : existing.submittedAt,
          fundedAt: status === "FUNDED" ? new Date() : existing.fundedAt,
        },
      });

      return NextResponse.json({ draw });
    }

    // 4. CREATE CHANGE ORDER (with threshold routing)
    if (action === "create_change_order") {
      const title = String(body.title || "").trim();
      const amount = Number(body.amount || 0);
      if (!title || !Number.isFinite(amount)) {
        return NextResponse.json({ error: "Title and valid CAD amount are required" }, { status: 400 });
      }
      const thresholdLimit = Number.isFinite(Number(body.thresholdLimit))
        ? Number(body.thresholdLimit)
        : 25_000;
      const requiresOwnerSignOff = Math.abs(amount) > thresholdLimit;
      const coNumber = `CO-${String(project.changeOrders.length + 1).padStart(3, "0")}`;

      const changeOrder = await prisma.changeOrder.create({
        data: {
          projectId: project.id,
          coNumber,
          title,
          contractorName: String(body.contractorName || "General Contractor").trim(),
          amount,
          thresholdLimit,
          requiresOwnerSignOff,
          status: "PENDING",
          notes: body.notes ? String(body.notes).trim() : null,
        },
      });

      return NextResponse.json({ changeOrder }, { status: 201 });
    }

    // 5. APPROVE / REJECT CHANGE ORDER (auto-adjusts Hard Costs & Contingency)
    if (action === "decide_change_order") {
      const changeOrderId = String(body.changeOrderId || "");
      const decision = String(body.decision || ""); // DM_APPROVED | OWNER_APPROVED | REJECTED
      const actorName = String(body.actorName || project.sponsorContact).trim();
      const actorRole = String(body.actorRole || "PROJECT_OWNER");
      const applyToBudget = body.applyToBudget !== false;

      const co = await prisma.changeOrder.findFirst({
        where: { id: changeOrderId, projectId: project.id },
      });
      if (!co) return NextResponse.json({ error: "Change order not found" }, { status: 404 });

      if (decision === "DM_APPROVED" && co.requiresOwnerSignOff) {
        return NextResponse.json(
          { error: `Amount exceeds CA$${co.thresholdLimit.toLocaleString("en-CA")} DM threshold — Owner sign-off required.` },
          { status: 403 }
        );
      }

      const shouldApply =
        (decision === "OWNER_APPROVED" || decision === "DM_APPROVED") &&
        applyToBudget &&
        !co.appliedToBudget;

      const updatedCo = await prisma.changeOrder.update({
        where: { id: co.id },
        data: {
          status: decision,
          approvedBy: actorName,
          approvedByRole: actorRole,
          approvedAt: new Date(),
          appliedToBudget: shouldApply ? true : co.appliedToBudget,
        },
      });

      if (shouldApply) {
        const nextHard = (project.hardCosts ?? 0) + co.amount;
        const nextCont = Math.max(0, (project.contingencyAmount ?? 0) - co.amount);
        await prisma.project.update({
          where: { id: project.id },
          data: {
            hardCosts: nextHard,
            ...(project.contingencyAmount !== null ? { contingencyAmount: nextCont } : {}),
          },
        });
      }

      await prisma.dealNote.create({
        data: {
          projectId: project.id,
          authorName: actorName,
          authorRole: actorRole === "DEVELOPMENT_MANAGER" ? "DEVELOPMENT_MANAGER" : "SPONSOR",
          content: `${co.coNumber} ("${co.title}", CA$${co.amount.toLocaleString("en-CA")}) marked ${decision.replace(/_/g, " ")}${shouldApply ? " and applied to Hard Costs / Contingency" : ""}.`,
        },
      });

      return NextResponse.json({ changeOrder: updatedCo });
    }

    // 6. CREATE RFI / SUBMITTAL
    if (action === "create_rfi") {
      const title = String(body.title || "").trim();
      const question = String(body.question || "").trim();
      if (!title || !question) {
        return NextResponse.json({ error: "Title and question/submittal scope are required" }, { status: 400 });
      }
      const kind = body.kind === "SUBMITTAL" ? "SUBMITTAL" : "RFI";
      const slaBusinessDays = Number.isFinite(Number(body.slaBusinessDays))
        ? Math.max(1, Number(body.slaBusinessDays))
        : 5;
      const prefix = kind === "SUBMITTAL" ? "SUB" : "RFI";
      const rfiNumber = `${prefix}-${String(project.rfiSubmittals.length + 1).padStart(3, "0")}`;
      // Approximate calendar days for business-day SLA
      const calendarDays = Math.ceil(slaBusinessDays * 1.4);
      const dueDate = body.dueDate
        ? new Date(body.dueDate)
        : new Date(Date.now() + calendarDays * 24 * 60 * 60 * 1000);

      const rfi = await prisma.rfiSubmittal.create({
        data: {
          projectId: project.id,
          rfiNumber,
          kind,
          title,
          assignedCategory: String(body.assignedCategory || "ARCHITECT"),
          assignedPartyName: body.assignedPartyName ? String(body.assignedPartyName).trim() : null,
          slaBusinessDays,
          dueDate,
          status: "OPEN",
          question,
        },
      });

      return NextResponse.json({ rfi }, { status: 201 });
    }

    // 7. RESPOND / CLOSE RFI
    if (action === "respond_rfi") {
      const rfiId = String(body.rfiId || "");
      const existing = await prisma.rfiSubmittal.findFirst({
        where: { id: rfiId, projectId: project.id },
      });
      if (!existing) return NextResponse.json({ error: "RFI/Submittal not found" }, { status: 404 });

      const status = String(body.status || "RESPONDED");
      const rfi = await prisma.rfiSubmittal.update({
        where: { id: existing.id },
        data: {
          status,
          responseText:
            typeof body.responseText === "string"
              ? body.responseText.trim()
              : existing.responseText,
          respondedBy: body.respondedBy ? String(body.respondedBy).trim() : existing.respondedBy,
          respondedAt: status === "RESPONDED" || status === "CLOSED" ? new Date() : existing.respondedAt,
        },
      });
      return NextResponse.json({ rfi });
    }

    // 8. PHASE 6 HANDOVER TO PROPERTY MANAGEMENT
    if (action === "handover_to_pm") {
      const pmFirm = String(body.propertyManagerName || project.propertyManagerName || "").trim();
      const pmContact = String(body.propertyManagerContact || project.propertyManagerContact || "").trim();
      const pmEmail = String(body.propertyManagerEmail || project.propertyManagerEmail || "").trim();
      const signedByName = String(body.signedByName || project.sponsorContact).trim();
      const checklistItems: string[] = Array.isArray(body.checklistItems) ? body.checklistItems : [];

      const detail = parseStatisticsDetail(project.statisticsDetail);
      detail.profileMode = "INCOME_PROPERTY";

      await prisma.$transaction([
        prisma.project.update({
          where: { id: project.id },
          data: {
            developmentPhase: "OCCUPANCY_HANDOVER",
            capitalStackMode: "ACTUAL",
            propertyManagerName: pmFirm || project.propertyManagerName,
            propertyManagerContact: pmContact || project.propertyManagerContact,
            propertyManagerEmail: pmEmail || project.propertyManagerEmail,
            statisticsDetail: JSON.stringify(detail),
          },
        }),
        prisma.phaseGateSignOff.create({
          data: {
            projectId: project.id,
            fromPhase: project.developmentPhase,
            toPhase: "OCCUPANCY_HANDOVER",
            signedByName,
            signedByRole: "PROJECT_OWNER",
            snapshotDocCount: project.documents.filter((d) => d.status !== "REQUESTED").length,
            approvedItemCnt: checklistItems.length,
            notes: `Formal Handover to Property Management (${pmFirm || "PM Team"}): ${checklistItems.join(", ") || "As-Builts, O&M Manuals, Warranties & Leases"}.`,
          },
        }),
        prisma.dealNote.create({
          data: {
            projectId: project.id,
            authorName: signedByName,
            authorRole: "SPONSOR",
            content: `Completed Development → Property Management Handover to ${pmFirm || "Property Management"}. Project Statistics profile switched to Existing Property (Actual Capital Stack).`,
          },
        }),
      ]);

      return NextResponse.json({ handedOver: true });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    console.error("POST /api/projects/[id]/development-ops error:", error);
    return NextResponse.json({ error: "Development operation failed" }, { status: 500 });
  }
}
