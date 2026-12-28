import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, hashPassword } from "@/lib/auth";
import {
  COMPANY_ROLE_PRESETS,
  extractPermissions,
  getPresetPermissions,
  type CompanyPermissionKey,
  type CompanyRole,
} from "@/lib/company-permissions";

const PERMISSION_KEYS: CompanyPermissionKey[] = [
  "canManageCompany",
  "canManageBilling",
  "canCreateProjects",
  "canEditProjects",
  "canManageDataRoom",
  "canViewFinancials",
  "canManageConsultants",
  "canApproveSignOffs",
];

async function resolveActiveUser() {
  const current = await getCurrentUser();
  if (current) {
    return prisma.user.findUnique({ where: { id: current.id } });
  }
  // Demo fallback when browsing without signing in: default to primary owner account
  return prisma.user.findFirst({
    where: { role: "PROJECT_OWNER" },
    orderBy: { createdAt: "asc" },
  });
}

async function ensureCompanyForUser(user: {
  id: string;
  email: string;
  name: string;
  role: string;
  organizationName: string;
  province: string;
  providerId: string | null;
}) {
  let membership = await prisma.companyMembership.findFirst({
    where: { userId: user.id },
    include: { company: true },
    orderBy: { createdAt: "asc" },
  });

  if (!membership) {
    const companyType =
      user.role === "SERVICE_PROVIDER" ? "SERVICE_PROVIDER_FIRM" : "OWNER_FIRM";
    const company = await prisma.company.create({
      data: {
        name: user.organizationName || `${user.name}'s Company`,
        companyType,
        province: user.province || "ON",
        billingEmail: user.email,
        providerId: user.providerId,
      },
    });
    const adminPerms = COMPANY_ROLE_PRESETS.COMPANY_ADMIN.permissions;
    membership = await prisma.companyMembership.create({
      data: {
        companyId: company.id,
        userId: user.id,
        companyRole: "COMPANY_ADMIN",
        department: "Executive / Principal",
        status: "ACTIVE",
        ...adminPerms,
      },
      include: { company: true },
    });

    // Seed two realistic demo employees for the primary Northbridge owner firm so
    // company & employee login testing works immediately out of the box.
    if (user.email.toLowerCase() === "elena@northbridge.ca") {
      const demoEmployees: {
        email: string;
        name: string;
        title: string;
        department: string;
        companyRole: CompanyRole;
      }[] = [
        {
          email: "david.chen@northbridge.ca",
          name: "David Chen",
          title: "Development Coordinator",
          department: "Development & Permits",
          companyRole: "PROJECT_COORDINATOR",
        },
        {
          email: "sophie.martin@northbridge.ca",
          name: "Sophie Martin, CFA",
          title: "Senior Acquisitions Analyst",
          department: "Acquisitions & Underwriting",
          companyRole: "ANALYST",
        },
      ];

      const demoPasswordHash = hashPassword("archeon2026");
      for (const emp of demoEmployees) {
        const empUser = await prisma.user.upsert({
          where: { email: emp.email },
          update: {},
          create: {
            email: emp.email,
            passwordHash: demoPasswordHash,
            name: emp.name,
            title: emp.title,
            role: "PROJECT_OWNER",
            organizationName: company.name,
            province: company.province,
          },
        });
        const perms = getPresetPermissions(emp.companyRole);
        await prisma.companyMembership.upsert({
          where: {
            companyId_userId: { companyId: company.id, userId: empUser.id },
          },
          update: {},
          create: {
            companyId: company.id,
            userId: empUser.id,
            companyRole: emp.companyRole,
            department: emp.department,
            status: "ACTIVE",
            ...perms,
          },
        });
      }
    }
  }

  return membership;
}

async function serializeCompanyPayload(companyId: string, currentUserId: string) {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              title: true,
              role: true,
              province: true,
              createdAt: true,
            },
          },
        },
        orderBy: [{ createdAt: "asc" }],
      },
    },
  });

  if (!company) return null;

  const members = company.members.map((m) => ({
    id: m.id,
    userId: m.userId,
    email: m.user.email,
    name: m.user.name,
    title: m.user.title,
    accountRole: m.user.role,
    companyRole: m.companyRole as CompanyRole,
    department: m.department,
    status: m.status,
    permissions: extractPermissions(m),
    createdAt: m.createdAt.toISOString(),
  }));

  const currentMembership = members.find((m) => m.userId === currentUserId) ?? null;

  return {
    company: {
      id: company.id,
      name: company.name,
      companyType: company.companyType,
      province: company.province,
      billingEmail: company.billingEmail,
      createdAt: company.createdAt.toISOString(),
    },
    currentMembership,
    members,
  };
}

export async function GET() {
  try {
    const user = await resolveActiveUser();
    if (!user) {
      return NextResponse.json({ error: "No active user found." }, { status: 401 });
    }

    const membership = await ensureCompanyForUser(user);
    const payload = await serializeCompanyPayload(membership.companyId, user.id);
    return NextResponse.json(payload);
  } catch (error) {
    console.error("GET /api/company error:", error);
    return NextResponse.json(
      { error: "Failed to load company & employee settings." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await resolveActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const membership = await ensureCompanyForUser(user);
    if (!membership.canManageCompany) {
      return NextResponse.json(
        {
          error:
            "Permission denied: only users with 'Manage Company & Employees' permission can modify company settings or employee permissions.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const action = String(body.action || "");

    if (action === "update_company") {
      const name = String(body.name || "").trim();
      if (!name) {
        return NextResponse.json({ error: "Company name is required." }, { status: 400 });
      }
      const province = String(body.province || membership.company.province || "ON").trim();
      const billingEmail = String(body.billingEmail || "").trim() || null;

      await prisma.company.update({
        where: { id: membership.companyId },
        data: { name, province, billingEmail },
      });

      const payload = await serializeCompanyPayload(membership.companyId, user.id);
      return NextResponse.json({ ok: true, ...payload });
    }

    if (action === "add_employee") {
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const title = String(body.title || "").trim() || null;
      const department = String(body.department || "").trim() || null;
      const companyRole = (
        body.companyRole in COMPANY_ROLE_PRESETS ? body.companyRole : "ANALYST"
      ) as CompanyRole;

      if (!name || !email) {
        return NextResponse.json(
          { error: "Employee name and work email are required." },
          { status: 400 }
        );
      }
      if (password.length < 6) {
        return NextResponse.json(
          { error: "Please set a login password of at least 6 characters for this employee." },
          { status: 400 }
        );
      }

      const presetPerms = getPresetPermissions(companyRole);
      const customPerms = body.permissions && typeof body.permissions === "object"
        ? body.permissions
        : {};
      const resolvedPerms = {
        ...presetPerms,
        ...Object.fromEntries(
          PERMISSION_KEYS.filter((k) => typeof customPerms[k] === "boolean").map((k) => [
            k,
            Boolean(customPerms[k]),
          ])
        ),
      };

      const existingUser = await prisma.user.findUnique({ where: { email } });
      let targetUserId: string;

      if (existingUser) {
        const alreadyMember = await prisma.companyMembership.findUnique({
          where: {
            companyId_userId: { companyId: membership.companyId, userId: existingUser.id },
          },
        });
        if (alreadyMember) {
          return NextResponse.json(
            { error: "That email is already an employee in this company." },
            { status: 409 }
          );
        }
        targetUserId = existingUser.id;
      } else {
        const createdUser = await prisma.user.create({
          data: {
            email,
            passwordHash: hashPassword(password),
            name,
            title,
            role: membership.company.companyType === "SERVICE_PROVIDER_FIRM"
              ? "SERVICE_PROVIDER"
              : "PROJECT_OWNER",
            organizationName: membership.company.name,
            province: membership.company.province,
          },
        });
        targetUserId = createdUser.id;
      }

      await prisma.companyMembership.create({
        data: {
          companyId: membership.companyId,
          userId: targetUserId,
          companyRole,
          department,
          status: "ACTIVE",
          ...resolvedPerms,
        },
      });

      const payload = await serializeCompanyPayload(membership.companyId, user.id);
      return NextResponse.json({ ok: true, ...payload }, { status: 201 });
    }

    if (action === "update_member") {
      const membershipId = String(body.membershipId || "");
      const target = await prisma.companyMembership.findFirst({
        where: { id: membershipId, companyId: membership.companyId },
      });
      if (!target) {
        return NextResponse.json({ error: "Employee membership not found." }, { status: 404 });
      }

      const updateData: Record<string, unknown> = {};

      if (typeof body.department === "string") {
        updateData.department = body.department.trim() || null;
      }

      if (body.companyRole && body.companyRole in COMPANY_ROLE_PRESETS) {
        updateData.companyRole = body.companyRole;
        if (body.applyRolePreset !== false) {
          Object.assign(updateData, getPresetPermissions(body.companyRole));
        }
      }

      if (body.permissions && typeof body.permissions === "object") {
        for (const k of PERMISSION_KEYS) {
          if (typeof body.permissions[k] === "boolean") {
            updateData[k] = Boolean(body.permissions[k]);
          }
        }
      }

      if (body.status === "ACTIVE" || body.status === "SUSPENDED") {
        updateData.status = body.status;
      }

      // Guard: never suspend or strip admin rights from the last active Company Admin
      const willBeAdmin =
        typeof updateData.canManageCompany === "boolean"
          ? updateData.canManageCompany
          : target.canManageCompany;
      const willBeActive =
        typeof updateData.status === "string"
          ? updateData.status === "ACTIVE"
          : target.status === "ACTIVE";

      if (target.canManageCompany && target.status === "ACTIVE" && (!willBeAdmin || !willBeActive)) {
        const otherActiveAdmins = await prisma.companyMembership.count({
          where: {
            companyId: membership.companyId,
            id: { not: target.id },
            canManageCompany: true,
            status: "ACTIVE",
          },
        });
        if (otherActiveAdmins === 0) {
          return NextResponse.json(
            { error: "At least one active Company Admin must remain in the company." },
            { status: 400 }
          );
        }
      }

      await prisma.companyMembership.update({
        where: { id: target.id },
        data: updateData,
      });

      const payload = await serializeCompanyPayload(membership.companyId, user.id);
      return NextResponse.json({ ok: true, ...payload });
    }

    if (action === "remove_member") {
      const membershipId = String(body.membershipId || "");
      const target = await prisma.companyMembership.findFirst({
        where: { id: membershipId, companyId: membership.companyId },
      });
      if (!target) {
        return NextResponse.json({ error: "Employee membership not found." }, { status: 404 });
      }
      if (target.userId === user.id) {
        return NextResponse.json(
          { error: "You cannot remove your own Company Admin account." },
          { status: 400 }
        );
      }

      await prisma.companyMembership.delete({ where: { id: target.id } });
      const payload = await serializeCompanyPayload(membership.companyId, user.id);
      return NextResponse.json({ ok: true, ...payload });
    }

    return NextResponse.json({ error: "Unsupported company action." }, { status: 400 });
  } catch (error) {
    console.error("POST /api/company error:", error);
    return NextResponse.json(
      { error: "Failed to update company settings." },
      { status: 500 }
    );
  }
}
