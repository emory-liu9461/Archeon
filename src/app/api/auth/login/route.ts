import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie, verifyPassword } from "@/lib/auth";
import {
  COMPANY_ROLE_PRESETS,
  extractPermissions,
  getPresetPermissions,
} from "@/lib/company-permissions";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
});

const DEMO_NORTHBRIDGE_EMPLOYEES: Record<
  string,
  {
    name: string;
    title: string;
    department: string;
    companyRole: "PROJECT_COORDINATOR" | "ANALYST";
  }
> = {
  "david.chen@northbridge.ca": {
    name: "David Chen",
    title: "Development Coordinator",
    department: "Development & Permits",
    companyRole: "PROJECT_COORDINATOR",
  },
  "sophie.martin@northbridge.ca": {
    name: "Sophie Martin, CFA",
    title: "Senior Acquisitions Analyst",
    department: "Acquisitions & Underwriting",
    companyRole: "ANALYST",
  },
};

async function ensureDemoEmployeeSeeded(email: string) {
  const spec = DEMO_NORTHBRIDGE_EMPLOYEES[email];
  if (!spec) return;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return;

  const owner = await prisma.user.findUnique({
    where: { email: "elena@northbridge.ca" },
    include: { companyMemberships: { include: { company: true }, take: 1 } },
  });
  if (!owner) return;

  let companyId = owner.companyMemberships[0]?.companyId;
  if (!companyId) {
    const company = await prisma.company.create({
      data: {
        name: owner.organizationName || "Northbridge Capital Partners",
        companyType: "OWNER_FIRM",
        province: owner.province || "ON",
        billingEmail: owner.email,
      },
    });
    companyId = company.id;
    await prisma.companyMembership.create({
      data: {
        companyId,
        userId: owner.id,
        companyRole: "COMPANY_ADMIN",
        department: "Executive / Principal",
        status: "ACTIVE",
        ...COMPANY_ROLE_PRESETS.COMPANY_ADMIN.permissions,
      },
    });
  }

  const empUser = await prisma.user.create({
    data: {
      email,
      passwordHash: hashPassword("archeon2026"),
      name: spec.name,
      title: spec.title,
      role: "PROJECT_OWNER",
      organizationName: owner.organizationName || "Northbridge Capital Partners",
      province: owner.province || "ON",
    },
  });
  await prisma.companyMembership.create({
    data: {
      companyId,
      userId: empUser.id,
      companyRole: spec.companyRole,
      department: spec.department,
      status: "ACTIVE",
      ...getPresetPermissions(spec.companyRole),
    },
  });
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = loginSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    await ensureDemoEmployeeSeeded(email);

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        provider: {
          select: { id: true, name: true, category: true },
        },
        companyMemberships: {
          include: {
            company: {
              select: { id: true, name: true, companyType: true },
            },
          },
          orderBy: { createdAt: "asc" },
          take: 1,
        },
      },
    });

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const membership = user.companyMemberships[0];
    if (membership && membership.status === "SUSPENDED") {
      return NextResponse.json(
        {
          error: `Your employee access for ${membership.company.name} has been suspended by a Company Admin.`,
        },
        { status: 403 }
      );
    }

    await setSessionCookie(user.id);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        title: user.title,
        role: user.role,
        organizationName: user.organizationName,
        province: user.province,
        providerId: user.providerId,
        providerName: user.provider?.name ?? null,
        providerCategory: user.provider?.category ?? null,
        company: membership
          ? {
              id: membership.company.id,
              name: membership.company.name,
              companyType: membership.company.companyType,
              companyRole: membership.companyRole,
              department: membership.department,
              status: membership.status,
              permissions: extractPermissions(membership),
            }
          : null,
      },
    });
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json({ error: "Failed to log in." }, { status: 500 });
  }
}
