import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";

async function saveUploadedDoc(file: File | null, prefix: string) {
  if (!file || file.size === 0) return null;
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const uniqueName = `${Date.now()}-${prefix}-${safeName}`;
  const uploadDir = path.join(process.cwd(), "public", "uploads", "guarantors");
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, uniqueName), buffer);
  return {
    fileName: file.name,
    fileUrl: `/uploads/guarantors/${uniqueName}`,
  };
}

function parseOptionalNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = await prisma.guarantorProfile.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Guarantor profile not found" }, { status: 404 });
    }

    const contentType = req.headers.get("content-type") || "";
    const data: Record<string, unknown> = {};

    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      const strFields = [
        "fullName",
        "title",
        "organizationName",
        "email",
        "phone",
        "city",
        "province",
        "residencyStatus",
        "entityRole",
        "creditScoreBand",
        "bio",
      ];
      for (const f of strFields) {
        if (fd.has(f)) {
          const val = String(fd.get(f) ?? "").trim();
          data[f] =
            f === "fullName" ||
            f === "organizationName" ||
            f === "city" ||
            f === "province" ||
            f === "residencyStatus" ||
            f === "entityRole" ||
            f === "creditScoreBand"
              ? val || existing[f as keyof typeof existing]
              : val || null;
        }
      }
      if (fd.has("netWorth")) data.netWorth = parseOptionalNumber(fd.get("netWorth")) ?? 0;
      if (fd.has("liquidAssets")) data.liquidAssets = parseOptionalNumber(fd.get("liquidAssets")) ?? 0;
      if (fd.has("realEstateEquity")) data.realEstateEquity = parseOptionalNumber(fd.get("realEstateEquity"));
      if (fd.has("contingentLiabilities"))
        data.contingentLiabilities = parseOptionalNumber(fd.get("contingentLiabilities"));
      if (fd.has("annualIncome")) data.annualIncome = parseOptionalNumber(fd.get("annualIncome"));
      if (fd.has("aumManaged")) data.aumManaged = parseOptionalNumber(fd.get("aumManaged"));
      if (fd.has("existingPropertiesCount")) {
        const n = parseOptionalNumber(fd.get("existingPropertiesCount"));
        data.existingPropertiesCount = n !== null ? Math.round(n) : null;
      }
      if (fd.has("yearsCreExperience")) {
        const n = parseOptionalNumber(fd.get("yearsCreExperience"));
        data.yearsCreExperience = n !== null ? Math.round(n) : null;
      }
      if (fd.has("idKycVerified")) data.idKycVerified = fd.get("idKycVerified") !== "false";
      if (fd.has("bankruptcyOrDefault"))
        data.bankruptcyOrDefault = fd.get("bankruptcyOrDefault") === "true";

      const pfsFile = fd.get("pfsFile");
      if (pfsFile instanceof File && pfsFile.size > 0) {
        const saved = await saveUploadedDoc(pfsFile, "pfs");
        if (saved) {
          data.pfsFileName = saved.fileName;
          data.pfsFileUrl = saved.fileUrl;
          data.pfsUpdatedAt = new Date();
        }
      }
      const noaFile = fd.get("noaFile");
      if (noaFile instanceof File && noaFile.size > 0) {
        const saved = await saveUploadedDoc(noaFile, "noa");
        if (saved) {
          data.noaFileName = saved.fileName;
          data.noaFileUrl = saved.fileUrl;
        }
      }
      const sreoFile = fd.get("sreoFile");
      if (sreoFile instanceof File && sreoFile.size > 0) {
        const saved = await saveUploadedDoc(sreoFile, "sreo");
        if (saved) {
          data.sreoFileName = saved.fileName;
          data.sreoFileUrl = saved.fileUrl;
        }
      }
    } else {
      const body = await req.json();
      if (typeof body.fullName === "string" && body.fullName.trim())
        data.fullName = body.fullName.trim();
      if (body.title !== undefined) data.title = body.title?.trim() || null;
      if (typeof body.organizationName === "string" && body.organizationName.trim())
        data.organizationName = body.organizationName.trim();
      if (body.email !== undefined) data.email = body.email?.trim() || null;
      if (body.phone !== undefined) data.phone = body.phone?.trim() || null;
      if (typeof body.city === "string" && body.city.trim()) data.city = body.city.trim();
      if (typeof body.province === "string" && body.province.trim())
        data.province = body.province.trim();
      if (typeof body.residencyStatus === "string") data.residencyStatus = body.residencyStatus;
      if (typeof body.entityRole === "string") data.entityRole = body.entityRole;
      if (body.netWorth !== undefined) data.netWorth = parseOptionalNumber(body.netWorth) ?? 0;
      if (body.liquidAssets !== undefined)
        data.liquidAssets = parseOptionalNumber(body.liquidAssets) ?? 0;
      if (body.realEstateEquity !== undefined)
        data.realEstateEquity = parseOptionalNumber(body.realEstateEquity);
      if (body.contingentLiabilities !== undefined)
        data.contingentLiabilities = parseOptionalNumber(body.contingentLiabilities);
      if (body.annualIncome !== undefined)
        data.annualIncome = parseOptionalNumber(body.annualIncome);
      if (typeof body.creditScoreBand === "string") data.creditScoreBand = body.creditScoreBand;
      if (body.aumManaged !== undefined) data.aumManaged = parseOptionalNumber(body.aumManaged);
      if (body.existingPropertiesCount !== undefined) {
        const n = parseOptionalNumber(body.existingPropertiesCount);
        data.existingPropertiesCount = n !== null ? Math.round(n) : null;
      }
      if (body.yearsCreExperience !== undefined) {
        const n = parseOptionalNumber(body.yearsCreExperience);
        data.yearsCreExperience = n !== null ? Math.round(n) : null;
      }
      if (body.bio !== undefined) data.bio = body.bio?.trim() || null;
      if (typeof body.idKycVerified === "boolean") data.idKycVerified = body.idKycVerified;
      if (typeof body.bankruptcyOrDefault === "boolean")
        data.bankruptcyOrDefault = body.bankruptcyOrDefault;
    }

    const guarantor = await prisma.guarantorProfile.update({
      where: { id },
      data,
      include: {
        projectLinks: {
          include: {
            project: {
              select: {
                id: true,
                code: true,
                name: true,
                city: true,
                region: true,
                status: true,
                loanAmount: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ guarantor });
  } catch (error) {
    console.error("PATCH /api/guarantors/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update guarantor profile" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.guarantorProfile.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/guarantors/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete guarantor profile" },
      { status: 500 }
    );
  }
}
