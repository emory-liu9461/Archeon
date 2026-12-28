import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "archeon_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 days

function getAuthSecret(): string {
  return process.env.AUTH_SECRET || "archeon-canada-local-dev-secret-change-in-prod";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function createSessionToken(userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): { uid: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8")) as {
      uid?: string;
      exp?: number;
    };
    if (!decoded.uid || !decoded.exp) return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return { uid: decoded.uid };
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string) {
  const token = createSessionToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

import type { CompanyPermissions, CompanyRole } from "./company-permissions";
import { extractPermissions } from "./company-permissions";

export interface SafeUserCompany {
  id: string;
  name: string;
  companyType: string;
  companyRole: CompanyRole;
  department: string | null;
  status: string;
  permissions: CompanyPermissions;
}

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  title: string | null;
  role: "PROJECT_OWNER" | "SERVICE_PROVIDER";
  organizationName: string;
  province: string;
  providerId: string | null;
  providerName?: string | null;
  providerCategory?: string | null;
  company?: SafeUserCompany | null;
}

export function isPropertyManagerProvider(user: SafeUser | null | undefined): boolean {
  return Boolean(
    user && user.role === "SERVICE_PROVIDER" && user.providerCategory === "PROPERTY_MANAGER"
  );
}

export function isDevelopmentManagerProvider(user: SafeUser | null | undefined): boolean {
  return Boolean(
    user && user.role === "SERVICE_PROVIDER" && user.providerCategory === "PROJECT_MANAGER"
  );
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const verified = verifySessionToken(token);
    if (!verified) return null;

    const user = await prisma.user.findUnique({
      where: { id: verified.uid },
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
    if (!user) return null;

    const membership = user.companyMemberships[0];
    if (membership && membership.status === "SUSPENDED") {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      title: user.title,
      role: user.role as "PROJECT_OWNER" | "SERVICE_PROVIDER",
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
            companyRole: membership.companyRole as CompanyRole,
            department: membership.department,
            status: membership.status,
            permissions: extractPermissions(membership),
          }
        : null,
    };
  } catch {
    return null;
  }
}
