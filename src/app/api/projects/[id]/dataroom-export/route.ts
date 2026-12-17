import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildDataRoomItems } from "@/lib/dataroom-folders";
import { buildDataRoomZip } from "@/lib/dataroom-export-server";

async function loadProjectForExport(projectId: string) {
  return prisma.project.findUnique({
    where: { id: projectId },
    include: {
      documents: {
        orderBy: [{ docType: "asc" }, { updatedAt: "desc" }],
        include: {
          versions: { orderBy: { versionNumber: "desc" } },
        },
      },
      portfolioRecords: {
        orderBy: [{ recordType: "asc" }, { createdAt: "desc" }],
      },
      projectGuarantors: {
        include: { guarantor: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
}

/**
 * GET /api/projects/[id]/dataroom-export
 * Downloads the full computer-organized project Data Room as a .zip archive.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const project = await loadProjectForExport(projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const includePriorVersions = searchParams.get("includePriorVersions") === "true";

    const items = buildDataRoomItems({
      documents: project.documents,
      portfolioRecords: project.portfolioRecords,
      projectGuarantors: project.projectGuarantors,
    });

    const { buffer, zipFileName } = await buildDataRoomZip({
      project,
      items,
      includePriorVersions,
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
    console.error("GET /api/projects/[id]/dataroom-export error:", error);
    return NextResponse.json({ error: "Failed to export Data Room" }, { status: 500 });
  }
}

/**
 * POST /api/projects/[id]/dataroom-export
 * Downloads a custom selection of checked files/folders as a computer-organized .zip archive.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const project = await loadProjectForExport(projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const selectionKeys: string[] = Array.isArray(body.selectionKeys)
      ? body.selectionKeys.map(String)
      : [];
    const includePriorVersions = Boolean(body.includePriorVersions);
    const packageLabel = body.packageLabel ? String(body.packageLabel) : undefined;

    const allItems = buildDataRoomItems({
      documents: project.documents,
      portfolioRecords: project.portfolioRecords,
      projectGuarantors: project.projectGuarantors,
    });

    const selectedSet = new Set(selectionKeys);
    const items =
      selectionKeys.length > 0
        ? allItems.filter((item) => selectedSet.has(item.selectionKey))
        : allItems;

    if (items.length === 0) {
      return NextResponse.json(
        { error: "No matching files selected for export." },
        { status: 400 }
      );
    }

    const { buffer, zipFileName } = await buildDataRoomZip({
      project,
      items,
      packageLabel: packageLabel || (selectionKeys.length > 0 ? "Selected_Package" : undefined),
      includePriorVersions,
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
    console.error("POST /api/projects/[id]/dataroom-export error:", error);
    return NextResponse.json({ error: "Failed to export selected files" }, { status: 500 });
  }
}
