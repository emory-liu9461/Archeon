import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { extractStatsFromTermSheet } from "@/lib/stats-extraction";
import { proposeStatisticsUpdate } from "@/lib/stats-proposals-server";
import { getDefaultMilestonesForCategory } from "@/lib/service-blueprint";
import { computeIntroductionFee, generateInvoiceNumber } from "@/lib/monetization";
import type { ServiceCategory } from "@/lib/constants";

const updateBidSchema = z.object({
  action: z.enum(["SHORTLIST", "AWARD", "DECLINE", "REOPEN"]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const json = await req.json();
    const parsed = updateBidSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const bid = await prisma.bid.findUnique({
      where: { id },
      include: {
        provider: true,
        requirement: {
          include: {
            project: {
              include: { requirements: true },
            },
          },
        },
      },
    });

    if (!bid) {
      return NextResponse.json({ error: "Bid not found" }, { status: 404 });
    }

    const { action } = parsed.data;
    const { requirement } = bid;
    const { project } = requirement;

    if (action === "SHORTLIST") {
      const updated = await prisma.bid.update({
        where: { id },
        data: { status: "SHORTLISTED" },
      });
      if (requirement.status !== "AWARDED") {
        await prisma.serviceRequirement.update({
          where: { id: requirement.id },
          data: { status: "SHORTLISTED" },
        });
      }
      return NextResponse.json({ bid: updated });
    }

    if (action === "DECLINE") {
      const updated = await prisma.bid.update({
        where: { id },
        data: { status: "DECLINED" },
      });
      return NextResponse.json({ bid: updated });
    }

    if (action === "REOPEN") {
      const updated = await prisma.bid.update({
        where: { id },
        data: { status: "SUBMITTED" },
      });
      return NextResponse.json({ bid: updated });
    }

    // AWARD workflow:
    // 1. Mark this bid AWARDED and other bids on the same requirement DECLINED
    await prisma.bid.updateMany({
      where: {
        requirementId: requirement.id,
        id: { not: id },
      },
      data: { status: "DECLINED" },
    });

    const awardedBid = await prisma.bid.update({
      where: { id },
      data: { status: "AWARDED" },
      include: { provider: true },
    });

    // 2. Mark requirement AWARDED
    await prisma.serviceRequirement.update({
      where: { id: requirement.id },
      data: {
        status: "AWARDED",
        awardedBidId: id,
      },
    });

    // 2b. Record test-mode Engagement Success / Award Connection Fee
    const existingAwardFee = await prisma.introductionFee.findFirst({
      where: {
        projectId: project.id,
        providerId: bid.providerId,
        triggerType: "BID_AWARD",
      },
    });
    if (!existingAwardFee) {
      const computed = computeIntroductionFee({
        serviceCategory: requirement.category,
        triggerType: "BID_AWARD",
      });
      await prisma.introductionFee.create({
        data: {
          projectId: project.id,
          requirementId: requirement.id,
          providerId: bid.providerId,
          ownerUserId: project.ownerUserId,
          triggerType: "BID_AWARD",
          serviceCategory: requirement.category,
          payerRole: computed.payerRole,
          feeAmountCad: computed.feeAmountCad,
          feeBasis: computed.feeBasis,
          status: "INVOICED",
          invoiceNumber: generateInvoiceNumber("INT"),
          notes: `Auto-generated when ${bid.provider.name} was awarded ${requirement.title}.`,
        },
      });
    }

    // 3. Seed default due diligence / closing milestones for this discipline if none exist yet
    const existingMilestones = await prisma.milestone.count({
      where: { requirementId: requirement.id },
    });

    if (existingMilestones === 0) {
      const templates = getDefaultMilestonesForCategory(
        requirement.category as ServiceCategory,
        bid.provider.name,
        project.targetCloseDate
      );
      await prisma.milestone.createMany({
        data: templates.map((t) => ({
          projectId: project.id,
          requirementId: requirement.id,
          title: t.title,
          phase: t.phase,
          ownerName: t.ownerName,
          status: "PENDING",
          dueDate: t.dueDate,
          notes: t.notes,
        })),
      });
    } else {
      // Update any TBD milestones for this requirement with the newly awarded firm name
      await prisma.milestone.updateMany({
        where: {
          requirementId: requirement.id,
          ownerName: { contains: "TBD" },
        },
        data: {
          ownerName: bid.provider.name,
          status: "IN_PROGRESS",
        },
      });
    }

    // 4. Advance project stage if still in SOURCING
    if (project.status === "SOURCING" || project.status === "INTAKE") {
      await prisma.project.update({
        where: { id: project.id },
        data: { status: "DILIGENCE" },
      });
    }

    // 5. An awarded lender term sheet carries the deal's debt terms: propose them for Project Statistics
    if (requirement.category === "LENDER" || requirement.category === "MORTGAGE_BROKER") {
      try {
        await proposeStatisticsUpdate(project.id, extractStatsFromTermSheet(bid), {
          sourceType: "TERM_SHEET",
          sourceLabel: `Awarded term sheet — ${bid.provider.name}`,
          sourceParty: bid.provider.name,
          sourceRole: "SERVICE_PROVIDER",
          sourceCategory: requirement.category,
          sourceBidId: bid.id,
        });
      } catch (err) {
        console.error("Term sheet statistics proposal failed:", err);
      }
    }

    // 6. Log system note in Deal Room
    await prisma.dealNote.create({
      data: {
        projectId: project.id,
        authorName: project.sponsorContact,
        authorRole: "SYSTEM",
        content: `Awarded ${requirement.title} to ${bid.provider.name} (Lead: ${bid.leadContact}). Deal team roster and closing milestones updated.`,
      },
    });

    return NextResponse.json({ bid: awardedBid });
  } catch (error) {
    console.error("PATCH /api/bids/[id] error:", error);
    return NextResponse.json({ error: "Failed to update bid" }, { status: 500 });
  }
}
