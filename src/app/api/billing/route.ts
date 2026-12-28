import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  SUBSCRIPTION_PLAN_MAP,
  computeIntroductionFee,
  generateInvoiceNumber,
  type BillingCycle,
  type IntroFeeTrigger,
  type SubscriptionTierKey,
} from "@/lib/monetization";

async function resolveOwnerUser() {
  const current = await getCurrentUser();
  if (current) {
    return prisma.user.findUnique({ where: { id: current.id } });
  }
  // Demo fallback: default to primary owner account so test billing works even without logging in
  return prisma.user.findFirst({
    where: { role: "PROJECT_OWNER" },
    orderBy: { createdAt: "asc" },
  });
}

export async function GET() {
  try {
    const [ownerUser, projectsCount, documentsCount, introFees, signedAgreements, projects, providers] =
      await Promise.all([
        resolveOwnerUser(),
        prisma.project.count(),
        prisma.projectDocument.count({ where: { status: { not: "REQUESTED" } } }),
        prisma.introductionFee.findMany({
          orderBy: { createdAt: "desc" },
          include: {
            project: { select: { id: true, code: true, name: true } },
            provider: { select: { id: true, name: true, category: true, contactName: true } },
          },
        }),
        prisma.providerFeeAgreement.findMany({
          orderBy: { signedAt: "desc" },
          include: {
            provider: { select: { id: true, name: true, category: true } },
          },
        }),
        prisma.project.findMany({
          orderBy: { createdAt: "desc" },
          select: { id: true, code: true, name: true },
        }),
        prisma.provider.findMany({
          orderBy: { name: "asc" },
          take: 40,
          select: { id: true, name: true, category: true, contactName: true },
        }),
      ]);

    const invoices = ownerUser
      ? await prisma.subscriptionInvoice.findMany({
          where: { userId: ownerUser.id },
          orderBy: { createdAt: "desc" },
        })
      : [];

    return NextResponse.json({
      testMode: true,
      owner: ownerUser
        ? {
            id: ownerUser.id,
            name: ownerUser.name,
            email: ownerUser.email,
            organizationName: ownerUser.organizationName,
            subscriptionTier: ownerUser.subscriptionTier,
            subscriptionStatus: ownerUser.subscriptionStatus,
            billingCycle: ownerUser.billingCycle,
            subscriptionRenewsAt: ownerUser.subscriptionRenewsAt,
            storageQuotaGb: ownerUser.storageQuotaGb,
          }
        : null,
      usage: {
        activeProjects: projectsCount,
        uploadedDocuments: documentsCount,
        estimatedStorageGb: Math.max(0.4, Math.round(documentsCount * 0.08 * 10) / 10),
      },
      invoices,
      introductionFees: introFees,
      signedAgreements,
      projects,
      providers,
    });
  } catch (error) {
    console.error("GET /api/billing error:", error);
    return NextResponse.json({ error: "Failed to load billing hub" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body.action || "");

    // 1. CHANGE OWNER SUBSCRIPTION PLAN (Test Mode)
    if (action === "change_plan") {
      const owner = await resolveOwnerUser();
      if (!owner) {
        return NextResponse.json({ error: "No owner account found" }, { status: 404 });
      }
      const tier = String(body.planTier || "PRO") as SubscriptionTierKey;
      const plan = SUBSCRIPTION_PLAN_MAP[tier];
      if (!plan) {
        return NextResponse.json({ error: "Invalid subscription tier" }, { status: 400 });
      }
      const billingCycle: BillingCycle = body.billingCycle === "ANNUAL" ? "ANNUAL" : "MONTHLY";
      const amountCad =
        billingCycle === "ANNUAL" ? plan.annualMonthlyCad * 12 : plan.monthlyCad;
      const taxCad = Math.round(amountCad * 0.13 * 100) / 100; // 13% HST (ON estimate)
      const totalCad = Math.round((amountCad + taxCad) * 100) / 100;
      const renewsAt = new Date(
        Date.now() + (billingCycle === "ANNUAL" ? 365 : 30) * 24 * 60 * 60 * 1000
      );

      await prisma.user.update({
        where: { id: owner.id },
        data: {
          subscriptionTier: tier,
          subscriptionStatus: "ACTIVE",
          billingCycle,
          subscriptionRenewsAt: renewsAt,
          storageQuotaGb: plan.storageQuotaGb,
        },
      });

      const invoice = await prisma.subscriptionInvoice.create({
        data: {
          userId: owner.id,
          invoiceNumber: generateInvoiceNumber("SUB"),
          planTier: tier,
          billingCycle,
          amountCad,
          taxCad,
          totalCad,
          status: "PAID",
          periodLabel: `${new Date().toLocaleDateString("en-CA", { month: "short", year: "numeric" })} (${billingCycle === "ANNUAL" ? "Annual" : "Monthly"} · Test)`,
        },
      });

      return NextResponse.json({ updated: true, invoice });
    }

    // 2. LOG A TEST INTRODUCTION FEE MANUALLY
    if (action === "create_intro_fee") {
      const projectId = String(body.projectId || "");
      const providerId = String(body.providerId || "");
      const triggerType = String(body.triggerType || "INVITATION_CONNECTION") as IntroFeeTrigger;
      if (!projectId || !providerId) {
        return NextResponse.json(
          { error: "Project and Service Provider are required" },
          { status: 400 }
        );
      }
      const [project, provider, owner] = await Promise.all([
        prisma.project.findUnique({ where: { id: projectId } }),
        prisma.provider.findUnique({ where: { id: providerId } }),
        resolveOwnerUser(),
      ]);
      if (!project || !provider) {
        return NextResponse.json({ error: "Project or provider not found" }, { status: 404 });
      }

      const computed = computeIntroductionFee({
        serviceCategory: provider.category,
        triggerType,
      });

      const fee = await prisma.introductionFee.create({
        data: {
          projectId: project.id,
          providerId: provider.id,
          ownerUserId: owner?.id ?? project.ownerUserId,
          triggerType,
          serviceCategory: provider.category,
          payerRole: body.payerRole ? String(body.payerRole) : computed.payerRole,
          feeAmountCad:
            body.feeAmountCad && Number.isFinite(Number(body.feeAmountCad))
              ? Number(body.feeAmountCad)
              : computed.feeAmountCad,
          feeBasis: computed.feeBasis,
          status: "INVOICED",
          invoiceNumber: generateInvoiceNumber("INT"),
          notes: body.notes ? String(body.notes).trim() : `Test introduction fee for ${provider.name}.`,
        },
      });

      return NextResponse.json({ fee }, { status: 201 });
    }

    // 3. MARK INTRODUCTION FEE PAID / WAIVED / INVOICED (Test Simulation)
    if (action === "update_intro_fee") {
      const feeId = String(body.feeId || "");
      const status = String(body.status || "PAID");
      const existing = await prisma.introductionFee.findUnique({ where: { id: feeId } });
      if (!existing) {
        return NextResponse.json({ error: "Introduction fee not found" }, { status: 404 });
      }

      const fee = await prisma.introductionFee.update({
        where: { id: existing.id },
        data: {
          status,
          paidAt: status === "PAID" ? new Date() : null,
        },
      });
      return NextResponse.json({ fee });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    console.error("POST /api/billing error:", error);
    return NextResponse.json({ error: "Billing action failed" }, { status: 500 });
  }
}
