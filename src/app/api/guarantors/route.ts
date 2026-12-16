import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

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

export async function GET() {
  try {
    const guarantors = await prisma.guarantorProfile.findMany({
      orderBy: [{ netWorth: "desc" }, { createdAt: "desc" }],
      include: {
        projectLinks: {
          orderBy: { createdAt: "desc" },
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
    return NextResponse.json({ guarantors });
  } catch (error) {
    console.error("GET /api/guarantors error:", error);
    return NextResponse.json(
      { error: "Failed to load guarantor profiles" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    const contentType = req.headers.get("content-type") || "";

    let fullName = "";
    let title: string | null = null;
    let organizationName = "";
    let email: string | null = null;
    let phone: string | null = null;
    let city = "Toronto";
    let province = "ON";
    let residencyStatus = "Canadian Resident";
    let entityRole = "Principal / Managing Partner";
    let netWorth = 0;
    let liquidAssets = 0;
    let realEstateEquity: number | null = null;
    let contingentLiabilities: number | null = null;
    let annualIncome: number | null = null;
    let creditScoreBand = "760+ (Prime)";
    let existingPropertiesCount: number | null = null;
    let aumManaged: number | null = null;
    let yearsCreExperience: number | null = null;
    let bio: string | null = null;
    let idKycVerified = true;
    let bankruptcyOrDefault = false;
    let pfsSaved: { fileName: string; fileUrl: string } | null = null;
    let noaSaved: { fileName: string; fileUrl: string } | null = null;
    let sreoSaved: { fileName: string; fileUrl: string } | null = null;

    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      fullName = String(fd.get("fullName") ?? "").trim();
      title = String(fd.get("title") ?? "").trim() || null;
      organizationName = String(fd.get("organizationName") ?? "").trim();
      email = String(fd.get("email") ?? "").trim() || null;
      phone = String(fd.get("phone") ?? "").trim() || null;
      city = String(fd.get("city") ?? "Toronto").trim() || "Toronto";
      province = String(fd.get("province") ?? "ON").trim() || "ON";
      residencyStatus =
        String(fd.get("residencyStatus") ?? "Canadian Resident").trim() ||
        "Canadian Resident";
      entityRole =
        String(fd.get("entityRole") ?? "Principal / Managing Partner").trim() ||
        "Principal / Managing Partner";
      netWorth = parseOptionalNumber(fd.get("netWorth")) ?? 0;
      liquidAssets = parseOptionalNumber(fd.get("liquidAssets")) ?? 0;
      realEstateEquity = parseOptionalNumber(fd.get("realEstateEquity"));
      contingentLiabilities = parseOptionalNumber(fd.get("contingentLiabilities"));
      annualIncome = parseOptionalNumber(fd.get("annualIncome"));
      creditScoreBand =
        String(fd.get("creditScoreBand") ?? "760+ (Prime)").trim() || "760+ (Prime)";
      const propCount = parseOptionalNumber(fd.get("existingPropertiesCount"));
      existingPropertiesCount = propCount !== null ? Math.round(propCount) : null;
      aumManaged = parseOptionalNumber(fd.get("aumManaged"));
      const yearsExp = parseOptionalNumber(fd.get("yearsCreExperience"));
      yearsCreExperience = yearsExp !== null ? Math.round(yearsExp) : null;
      bio = String(fd.get("bio") ?? "").trim() || null;
      idKycVerified = fd.get("idKycVerified") !== "false";
      bankruptcyOrDefault = fd.get("bankruptcyOrDefault") === "true";

      const pfsFile = fd.get("pfsFile");
      const noaFile = fd.get("noaFile");
      const sreoFile = fd.get("sreoFile");
      if (pfsFile instanceof File) pfsSaved = await saveUploadedDoc(pfsFile, "pfs");
      if (noaFile instanceof File) noaSaved = await saveUploadedDoc(noaFile, "noa");
      if (sreoFile instanceof File) sreoSaved = await saveUploadedDoc(sreoFile, "sreo");
    } else {
      const body = await req.json();
      fullName = String(body.fullName ?? "").trim();
      title = body.title ? String(body.title).trim() : null;
      organizationName = String(body.organizationName ?? "").trim();
      email = body.email ? String(body.email).trim() : null;
      phone = body.phone ? String(body.phone).trim() : null;
      city = String(body.city ?? "Toronto").trim() || "Toronto";
      province = String(body.province ?? "ON").trim() || "ON";
      residencyStatus = String(body.residencyStatus ?? "Canadian Resident");
      entityRole = String(body.entityRole ?? "Principal / Managing Partner");
      netWorth = parseOptionalNumber(body.netWorth) ?? 0;
      liquidAssets = parseOptionalNumber(body.liquidAssets) ?? 0;
      realEstateEquity = parseOptionalNumber(body.realEstateEquity);
      contingentLiabilities = parseOptionalNumber(body.contingentLiabilities);
      annualIncome = parseOptionalNumber(body.annualIncome);
      creditScoreBand = String(body.creditScoreBand ?? "760+ (Prime)");
      const propCount = parseOptionalNumber(body.existingPropertiesCount);
      existingPropertiesCount = propCount !== null ? Math.round(propCount) : null;
      aumManaged = parseOptionalNumber(body.aumManaged);
      const yearsExp = parseOptionalNumber(body.yearsCreExperience);
      yearsCreExperience = yearsExp !== null ? Math.round(yearsExp) : null;
      bio = body.bio ? String(body.bio).trim() : null;
      idKycVerified = body.idKycVerified !== false;
      bankruptcyOrDefault = Boolean(body.bankruptcyOrDefault);
    }

    if (!fullName || !organizationName) {
      return NextResponse.json(
        { error: "Full name and organization name are required." },
        { status: 400 }
      );
    }

    const guarantor = await prisma.guarantorProfile.create({
      data: {
        ownerUserId: currentUser?.id ?? null,
        fullName,
        title,
        organizationName,
        email,
        phone,
        city,
        province,
        residencyStatus,
        entityRole,
        netWorth,
        liquidAssets,
        realEstateEquity,
        contingentLiabilities,
        annualIncome,
        creditScoreBand,
        existingPropertiesCount,
        aumManaged,
        yearsCreExperience,
        bio,
        pfsFileName: pfsSaved?.fileName ?? null,
        pfsFileUrl: pfsSaved?.fileUrl ?? null,
        pfsUpdatedAt: pfsSaved ? new Date() : null,
        noaFileName: noaSaved?.fileName ?? null,
        noaFileUrl: noaSaved?.fileUrl ?? null,
        sreoFileName: sreoSaved?.fileName ?? null,
        sreoFileUrl: sreoSaved?.fileUrl ?? null,
        idKycVerified,
        bankruptcyOrDefault,
      },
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

    return NextResponse.json({ guarantor }, { status: 201 });
  } catch (error) {
    console.error("POST /api/guarantors error:", error);
    return NextResponse.json(
      { error: "Failed to create guarantor profile" },
      { status: 500 }
    );
  }
}
