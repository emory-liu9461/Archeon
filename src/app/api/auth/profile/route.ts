import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";

export async function PATCH(req: Request) {
  try {
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json(
        { error: "Please sign in to update your profile." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const title = typeof body.title === "string" ? body.title.trim() || null : undefined;
    const organizationName =
      typeof body.organizationName === "string" ? body.organizationName.trim() : undefined;
    const province = typeof body.province === "string" ? body.province.trim() : undefined;
    const currentPassword =
      typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    if (!name) {
      return NextResponse.json({ error: "Full name is required." }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { id: current.id } });
    if (!existing) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const updateData: {
      name: string;
      title?: string | null;
      organizationName?: string;
      province?: string;
      passwordHash?: string;
    } = { name };

    if (title !== undefined) updateData.title = title;
    if (organizationName) updateData.organizationName = organizationName;
    if (province) updateData.province = province;

    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      if (!currentPassword || !verifyPassword(currentPassword, existing.passwordHash)) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }
      updateData.passwordHash = hashPassword(newPassword);
    }

    await prisma.user.update({
      where: { id: current.id },
      data: updateData,
    });

    const updatedUser = await getCurrentUser();
    return NextResponse.json({ ok: true, user: updatedUser });
  } catch (error) {
    console.error("PATCH /api/auth/profile error:", error);
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}
