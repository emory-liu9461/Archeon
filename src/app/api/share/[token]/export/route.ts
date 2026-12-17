import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonArray } from "@/lib/constants";
import { buildDataRoomItems } from "@/lib/dataroom-folders";
import { buildDataRoomZip } from "@/lib/dataroom-export-server";

/**
 * GET /api/share/[token]/export
 * Allows a non-connected external recipient to download the packaged folder .zip
 * containing only the files shared in their ExternalSharePackage.
 */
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
            documents: {
              orderBy: { createdAt: "desc" },
              include: {
                versions: { orderBy: { versionNumber: "desc" } },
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
        { error: "This package link has been revoked." },
        { status: 410 }
      );
    }
    if (pkg.expiresAt && pkg.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "This package link has expired." },
        { status: 410 }
      );
    }

    const sharedKeys = new Set(parseJsonArray(pkg.sharedDocumentIds));
    const allItems = buildDataRoomItems({
      documents: pkg.project.documents,
      portfolioRecords: pkg.project.portfolioRecords,
      projectGuarantors: pkg.includeGuarantors
        ? pkg.project.projectGuarantors.filter((pg) => pg.shareWithLenders)
        : [],
    });

    const items = allItems.filter(
      (item) =>
        sharedKeys.has(item.selectionKey) ||
        (pkg.includeGuarantors && item.kind === "GUARANTOR_FILE")
    );

    const { buffer, zipFileName } = await buildDataRoomZip({
      project: pkg.project,
      items,
      packageLabel: pkg.packageTitle,
      includePriorVersions: false,
      enforceDownloadPermissions: true,
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${zipFileName}"`,
        "Content-Length": String(buffer.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/share/[token]/export error:", error);
    return NextResponse.json({ error: "Failed to export external package" }, { status: 500 });
  }
}
