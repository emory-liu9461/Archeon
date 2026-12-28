export type SubscriptionTierKey = "STARTER" | "PRO" | "INSTITUTIONAL";
export type BillingCycle = "MONTHLY" | "ANNUAL";
export type IntroFeeTrigger = "INVITATION_CONNECTION" | "BID_AWARD" | "INFO_UNLOCK";

export interface SubscriptionPlanMeta {
  tier: SubscriptionTierKey;
  name: string;
  tagline: string;
  monthlyCad: number;
  annualMonthlyCad: number; // per-month rate when billed annually
  maxActiveProjects: number | null; // null = unlimited
  storageQuotaGb: number;
  features: string[];
  highlighted?: boolean;
}

export const OWNER_SUBSCRIPTION_PLANS: SubscriptionPlanMeta[] = [
  {
    tier: "STARTER",
    name: "Starter",
    tagline: "Single-asset owners testing Archeon",
    monthlyCad: 0,
    annualMonthlyCad: 0,
    maxActiveProjects: 2,
    storageQuotaGb: 5,
    features: [
      "Up to 2 active properties or projects",
      "5 GB Canadian Data Room storage",
      "Core Portfolio Vault & version control",
      "Browse Canadian CRE Service Marketplace",
    ],
  },
  {
    tier: "PRO",
    name: "Owner Pro",
    tagline: "Active CRE owners & private developers",
    monthlyCad: 149,
    annualMonthlyCad: 129,
    maxActiveProjects: 15,
    storageQuotaGb: 50,
    highlighted: true,
    features: [
      "Up to 15 active properties & developments",
      "50 GB Canadian Data Room (ca-central-1)",
      "6-Phase Development Manager & Co-DM workflows",
      "Unlimited External Share Packages & ZIP exports",
      "Closing CPs, Lender Draws, Change Orders & RFIs",
      "Lease renewal alerts & CAM / OpEx reconciliation",
    ],
  },
  {
    tier: "INSTITUTIONAL",
    name: "Institutional Portfolio",
    tagline: "Multi-asset funds, family offices & syndicators",
    monthlyCad: 399,
    annualMonthlyCad: 349,
    maxActiveProjects: null,
    storageQuotaGb: 500,
    features: [
      "Unlimited active properties & developments",
      "500 GB Canadian Data Room storage",
      "Multi-seat Owner, DM & Property Manager teams",
      "Priority Lender & Specialist matching",
      "Multi-party document sign-offs & full audit log",
      "Optional Bring-Your-Own S3 / SharePoint bucket",
    ],
  },
];

export const SUBSCRIPTION_PLAN_MAP: Record<SubscriptionTierKey, SubscriptionPlanMeta> =
  Object.fromEntries(OWNER_SUBSCRIPTION_PLANS.map((p) => [p.tier, p])) as Record<
    SubscriptionTierKey,
    SubscriptionPlanMeta
  >;

const CAPITAL_AND_GC_CATEGORIES = new Set([
  "LENDER",
  "EQUITY_RAISER",
  "MORTGAGE_BROKER",
  "GENERAL_CONTRACTOR",
]);

export interface ComputedIntroFee {
  feeAmountCad: number;
  feeBasis: string;
  payerRole: "SERVICE_PROVIDER" | "PROJECT_OWNER" | "SPLIT";
}

/**
 * Computes the test-mode platform introduction fee (CAD) when Archeon connects
 * an Owner with a Service Provider.
 */
export function computeIntroductionFee(params: {
  serviceCategory: string;
  triggerType: IntroFeeTrigger;
}): ComputedIntroFee {
  const isCapitalOrGc = CAPITAL_AND_GC_CATEGORIES.has(params.serviceCategory);

  if (params.triggerType === "BID_AWARD") {
    return isCapitalOrGc
      ? {
          feeAmountCad: 950,
          feeBasis: "Capital / GC Award Connection Fee (Test)",
          payerRole: "SERVICE_PROVIDER",
        }
      : {
          feeAmountCad: 395,
          feeBasis: "Consultant Engagement Success Fee (Test)",
          payerRole: "SERVICE_PROVIDER",
        };
  }

  if (params.triggerType === "INFO_UNLOCK") {
    return {
      feeAmountCad: isCapitalOrGc ? 195 : 95,
      feeBasis: "Verified Deal Room Unlock Fee (Test)",
      payerRole: "SERVICE_PROVIDER",
    };
  }

  // INVITATION_CONNECTION
  return isCapitalOrGc
    ? {
        feeAmountCad: 295,
        feeBasis: "Capital / GC Qualified Introduction Fee (Test)",
        payerRole: "SERVICE_PROVIDER",
      }
    : {
        feeAmountCad: 145,
        feeBasis: "Specialist Qualified Introduction Fee (Test)",
        payerRole: "SERVICE_PROVIDER",
      };
}

export function generateInvoiceNumber(prefix: "SUB" | "INT"): string {
  const yr = new Date().getFullYear();
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `ARC-${prefix}-${yr}-${rand}`;
}
