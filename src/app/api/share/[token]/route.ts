import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonArray } from "@/lib/constants";

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const pkg = await prisma.externalSharePackage.findUnique({
      where: { token },
      include: {
        project: {
          include: {
            ownerUser: { select: { email: true } },
            documents: {
              orderBy: { createdAt: "desc" },
              include: {
                versions: {
                  orderBy: { versionNumber: "desc" },
                },
              },
            },
            portfolioRecords: {
              orderBy: { createdAt: "desc" },
            },
            projectGuarantors: {
              include: { guarantor: true },
              orderBy: { createdAt: "asc" },
            },
          },
        },
      },
    });

    if (!pkg) {
      return NextResponse.json({ error: "Share package not found" }, { status: 404 });
    }

    if (pkg.status === "REVOKED") {
      return NextResponse.json(
        { error: "This external package link has been revoked by the Project Owner." },
        { status: 410 }
      );
    }

    if (pkg.expiresAt && pkg.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "This external package link has expired. Please contact the Project Owner for a fresh link." },
        { status: 410 }
      );
    }

    // Mark as VIEWED on first open
    if (pkg.status === "SENT" || !pkg.viewedAt) {
      await prisma.externalSharePackage.update({
        where: { id: pkg.id },
        data: {
          viewedAt: pkg.viewedAt ?? new Date(),
          status: pkg.status === "SENT" ? "VIEWED" : pkg.status,
        },
      });
    }

    const sharedDocIds = new Set(parseJsonArray(pkg.sharedDocumentIds));
    const sharedProjectDocs = pkg.project.documents.filter((d) => sharedDocIds.has(d.id));
    const sharedPortfolioDocs = pkg.project.portfolioRecords
      .filter((r) => sharedDocIds.has(`pr:${r.id}`))
      .map((r) => ({
        id: `pr:${r.id}`,
        projectId: pkg.project.id,
        docType: r.recordType === "LEASE" ? "LEASES_ESTOPPELS" : "OPERATING_BILLS",
        title: r.title,
        status: r.status,
        summaryData: [
          r.counterparty,
          r.areaSqFt ? `${r.areaSqFt.toLocaleString("en-CA")} SF` : null,
          r.amountAnnual
            ? `CA$${r.amountAnnual.toLocaleString("en-CA")}/yr`
            : r.amountMonthly
              ? `CA$${r.amountMonthly.toLocaleString("en-CA")}/mo`
              : null,
          r.notes,
        ]
          .filter(Boolean)
          .join(" · "),
        fileName: r.fileName,
        fileUrl: r.fileUrl,
        relevantCategories: "[]",
        shareWithInvited: true,
        accessScope: "DISCIPLINE_SCOPED",
        allowDownload: true,
        allowInterPartyForward: true,
        uploadedBy: r.uploadedBy,
        uploadedByRole: r.uploadedByRole,
        sourceCategory: null,
        autoRoutedTo: "[]",
        versionNumber: 1,
        latestChangeNote: null,
        versions: [],
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      }));
    const sharedDocuments = [...sharedProjectDocs, ...sharedPortfolioDocs];

    let requestedItems: unknown[] = [];
    try {
      const parsed = JSON.parse(pkg.requestedItems);
      if (Array.isArray(parsed)) requestedItems = parsed;
    } catch {
      requestedItems = [];
    }

    // Also show any files this external recipient has already uploaded back into the Owner's Vault
    const uploadedByExternal = pkg.project.documents.filter(
      (d) =>
        d.uploadedByRole === "SERVICE_PROVIDER" &&
        d.uploadedBy &&
        d.uploadedBy.toLowerCase().includes(pkg.recipientFirm.toLowerCase())
    );

    const guarantors = pkg.includeGuarantors
      ? pkg.project.projectGuarantors
          .filter((pg) => pg.shareWithLenders)
          .map((pg) => ({
            id: pg.guarantor.id,
            fullName: pg.guarantor.fullName,
            title: pg.guarantor.title,
            organizationName: pg.guarantor.organizationName,
            city: pg.guarantor.city,
            province: pg.guarantor.province,
            residencyStatus: pg.guarantor.residencyStatus,
            guaranteeType: pg.guaranteeType,
            guaranteePct: pg.guaranteePct,
            netWorth: pg.guarantor.netWorth,
            liquidAssets: pg.guarantor.liquidAssets,
            creditScoreBand: pg.guarantor.creditScoreBand,
            aumManaged: pg.guarantor.aumManaged,
            yearsCreExperience: pg.guarantor.yearsCreExperience,
            pfsFileName: pg.guarantor.pfsFileName,
            pfsFileUrl: pg.guarantor.pfsFileUrl,
          }))
      : [];

    return NextResponse.json({
      package: {
        id: pkg.id,
        token: pkg.token,
        recipientRole: pkg.recipientRole,
        recipientFirm: pkg.recipientFirm,
        recipientName: pkg.recipientName,
        recipientEmail: pkg.recipientEmail,
        packageTitle: pkg.packageTitle,
        message: pkg.message,
        allowExternalUploads: pkg.allowExternalUploads,
        includeGuarantors: pkg.includeGuarantors,
        status: pkg.status === "SENT" ? "VIEWED" : pkg.status,
        sentAt: pkg.sentAt,
        viewedAt: pkg.viewedAt ?? new Date().toISOString(),
        expiresAt: pkg.expiresAt,
      },
      project: {
        id: pkg.project.id,
        code: pkg.project.code,
        name: pkg.project.name,
        sponsorName: pkg.project.sponsorName,
        sponsorContact: pkg.project.sponsorContact,
        sponsorEmail:
          pkg.project.ownerUser?.email || pkg.project.propertyManagerEmail || "",
        address: pkg.project.address,
        city: pkg.project.city,
        region: pkg.project.region,
        currency: pkg.project.currency,
        dealType: pkg.project.dealType,
        assetClass: pkg.project.assetClass,
        purchasePrice: pkg.project.purchasePrice,
        loanAmount: pkg.project.loanAmount,
        squareFeet: pkg.project.squareFeet,
        units: pkg.project.units,
        inPlaceNoi: pkg.project.inPlaceNoi,
        occupancyPct: pkg.project.occupancyPct,
        waltYears: pkg.project.waltYears,
        targetCloseDate: pkg.project.targetCloseDate,
        description: pkg.project.description,
      },
      sharedDocuments,
      requestedItems,
      uploadedByExternal,
      guarantors,
    });
  } catch (error) {
    console.error("GET /api/share/[token] error:", error);
    return NextResponse.json(
      { error: "Failed to load external package" },
      { status: 500 }
    );
  }
}
