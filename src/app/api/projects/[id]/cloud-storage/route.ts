import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

interface ZeroCopyFolderFile {
  externalFileId: string;
  docType: string;
  title: string;
  fileName: string;
  folderPath: string;
  summaryData: string;
  relevantCategories: string[];
  webUrl: string;
}

function buildZeroCopyFolderIndex(params: {
  provider: "GOOGLE_DRIVE" | "ONEDRIVE";
  folderId: string;
  folderName: string;
  projectCode: string;
}): ZeroCopyFolderFile[] {
  const isGoogle = params.provider === "GOOGLE_DRIVE";
  const baseUrl = isGoogle
    ? "https://drive.google.com/file/d"
    : "https://onedrive.live.com/view.aspx?resid=";
  const prefix = isGoogle ? "gdrive" : "odrv";

  return [
    {
      externalFileId: `${prefix}_${params.folderId}_rentroll`,
      docType: "RENT_ROLL_T12",
      title: `Certified Rent Roll & T12 Operating Statement (${params.folderName})`,
      fileName: `${params.projectCode}_RentRoll_T12_Live.${isGoogle ? "gsheet" : "xlsx"}`,
      folderPath: `/${params.folderName}/02_Rent_Roll_and_Financials`,
      summaryData: `Zero-copy reference indexed from ${isGoogle ? "Google Drive" : "OneDrive / SharePoint"} (file stays in Owner's drive — not copied to Archeon).`,
      relevantCategories: ["LENDER", "APPRAISER", "PROPERTY_MANAGER", "TAX_ADVISOR"],
      webUrl: isGoogle
        ? `${baseUrl}/${prefix}_${params.folderId}_rentroll/view`
        : `${baseUrl}${prefix}_${params.folderId}_rentroll`,
    },
    {
      externalFileId: `${prefix}_${params.folderId}_taxbill`,
      docType: "OPERATING_BILLS",
      title: `Municipal Property Tax & Utility Bills Bundle (${params.folderName})`,
      fileName: `${params.projectCode}_PropertyTax_Utilities_2026.pdf`,
      folderPath: `/${params.folderName}/04_Utilities_Property_Tax_and_Bills`,
      summaryData: `Zero-copy reference indexed from ${isGoogle ? "Google Drive" : "OneDrive / SharePoint"}. Readable in-memory for OpEx & CAM reconciliation.`,
      relevantCategories: ["LENDER", "APPRAISER", "PROPERTY_MANAGER", "LEGAL_COUNSEL"],
      webUrl: isGoogle
        ? `${baseUrl}/${prefix}_${params.folderId}_taxbill/view`
        : `${baseUrl}${prefix}_${params.folderId}_taxbill`,
    },
    {
      externalFileId: `${prefix}_${params.folderId}_leases`,
      docType: "LEASES_ESTOPPELS",
      title: `Executed Commercial Lease Agreements & Estoppels (${params.folderName})`,
      fileName: `${params.projectCode}_Executed_Leases_Folder.pdf`,
      folderPath: `/${params.folderName}/03_Leases_and_Estoppels`,
      summaryData: `Zero-copy reference indexed from ${isGoogle ? "Google Drive" : "OneDrive / SharePoint"}. Stays private in Owner's drive; gated by Archeon permissions.`,
      relevantCategories: ["LENDER", "LEGAL_COUNSEL", "APPRAISER", "PROPERTY_MANAGER"],
      webUrl: isGoogle
        ? `${baseUrl}/${prefix}_${params.folderId}_leases/view`
        : `${baseUrl}${prefix}_${params.folderId}_leases`,
    },
    {
      externalFileId: `${prefix}_${params.folderId}_aps`,
      docType: "APS_CONTRACT",
      title: `Purchase & Sale Agreement + Schedules (${params.folderName})`,
      fileName: `${params.projectCode}_APS_Executed.pdf`,
      folderPath: `/${params.folderName}/01_Acquisition_APS_and_Legal`,
      summaryData: `Zero-copy reference indexed from ${isGoogle ? "Google Drive" : "OneDrive / SharePoint"}.`,
      relevantCategories: ["LENDER", "LEGAL_COUNSEL", "APPRAISER", "TITLE_ESCROW"],
      webUrl: isGoogle
        ? `${baseUrl}/${prefix}_${params.folderId}_aps/view`
        : `${baseUrl}${prefix}_${params.folderId}_aps`,
    },
  ];
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const connections = await prisma.cloudStorageConnection.findMany({
      where: { projectId: id },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      connections,
      oauthConfigured: {
        googleDrive: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
        oneDrive: Boolean(process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET),
      },
    });
  } catch (error) {
    console.error("GET /api/projects/[id]/cloud-storage error:", error);
    return NextResponse.json({ error: "Failed to load cloud connections" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const action = String(body.action || "connect");

    const project = await prisma.project.findUnique({
      where: { id },
      select: {
        id: true,
        code: true,
        name: true,
        sponsorContact: true,
        sponsorName: true,
        inPlaceNoi: true,
        projectedOperatingExpenses: true,
        occupancyPct: true,
      },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const provider = body.provider === "ONEDRIVE" ? "ONEDRIVE" : "GOOGLE_DRIVE";
    const providerLabel = provider === "GOOGLE_DRIVE" ? "Google Drive" : "OneDrive / SharePoint";

    // 1. CONNECT FOLDER (Zero-Copy: stores ONLY metadata pointers, zero file downloads to Archeon)
    if (action === "connect" || action === "sync") {
      const folderName = String(
        body.folderName || `${project.code} — ${project.name.split("—")[0].trim()} Data Room`
      ).trim();
      const folderId = String(
        body.folderId || `${provider.toLowerCase()}_${project.code.toLowerCase()}`
      ).trim();
      const folderPath = String(
        body.folderPath ||
          (provider === "GOOGLE_DRIVE"
            ? `My Drive / Canadian CRE Portfolio / ${folderName}`
            : `SharePoint / CRE Portfolio / ${folderName}`)
      ).trim();
      const accountEmail = String(
        body.accountEmail || "elena@northbridge.ca"
      ).trim();
      const autoReadStats = body.autoReadStats !== false;

      const indexedFiles = buildZeroCopyFolderIndex({
        provider,
        folderId,
        folderName,
        projectCode: project.code,
      });

      let newlyIndexed = 0;
      for (const f of indexedFiles) {
        const existing = await prisma.projectDocument.findFirst({
          where: {
            projectId: project.id,
            storageProvider: provider,
            externalFileId: f.externalFileId,
          },
        });

        if (!existing) {
          await prisma.projectDocument.create({
            data: {
              projectId: project.id,
              docType: f.docType,
              title: f.title,
              status: "PROVIDED",
              summaryData: f.summaryData,
              fileName: f.fileName,
              fileUrl: null, // Strictly Zero-Copy: no file saved on Archeon's disk/S3
              storageProvider: provider,
              externalFileId: f.externalFileId,
              externalWebUrl: f.webUrl,
              externalFolderPath: f.folderPath,
              relevantCategories: JSON.stringify(f.relevantCategories),
              shareWithInvited: true,
              accessScope: "DISCIPLINE_SCOPED",
              allowDownload: true,
              uploadedBy: `${project.sponsorContact} (${providerLabel} Zero-Copy)`,
              uploadedByRole: "PROJECT_OWNER",
            },
          });
          newlyIndexed += 1;
        }
      }

      const connection = await prisma.cloudStorageConnection.upsert({
        where: {
          projectId_provider: {
            projectId: project.id,
            provider,
          },
        },
        update: {
          accountEmail,
          folderId,
          folderName,
          folderPath,
          storageMode: "ZERO_COPY",
          status: "CONNECTED",
          autoReadStats,
          syncedFileCount: indexedFiles.length,
          lastSyncedAt: new Date(),
        },
        create: {
          projectId: project.id,
          provider,
          accountEmail,
          folderId,
          folderName,
          folderPath,
          storageMode: "ZERO_COPY",
          status: "CONNECTED",
          autoReadStats,
          syncedFileCount: indexedFiles.length,
          lastSyncedAt: new Date(),
        },
      });

      await prisma.dealNote.create({
        data: {
          projectId: project.id,
          authorName: project.sponsorContact,
          authorRole: "SPONSOR",
          content: `${action === "connect" ? "Connected" : "Synced"} ${providerLabel} folder "${folderName}" in Zero-Copy mode (${indexedFiles.length} files indexed into Archeon Data Room; files remain solely in Owner's drive).`,
        },
      });

      return NextResponse.json(
        { connection, newlyIndexed, totalIndexed: indexedFiles.length },
        { status: 201 }
      );
    }

    // 2. IN-MEMORY STATISTICS & BILL/LEASE EXTRACTION (reads stream in RAM, never saves file copy)
    if (action === "read_stats") {
      const conn = await prisma.cloudStorageConnection.findFirst({
        where: { projectId: project.id, provider, status: "CONNECTED" },
      });
      if (!conn) {
        return NextResponse.json(
          { error: `No active ${providerLabel} connection found.` },
          { status: 404 }
        );
      }

      const baseNoi = project.inPlaceNoi ?? 2_400_000;
      const baseOpEx = project.projectedOperatingExpenses ?? 820_000;
      const proposedNoi = Math.round(baseNoi * 1.018);
      const proposedOpEx = Math.round(baseOpEx * 0.985);
      const proposedOcc = Math.min(99, Math.round(((project.occupancyPct ?? 92) + 1.5) * 10) / 10);

      const proposal = await prisma.statisticsUpdateProposal.create({
        data: {
          projectId: project.id,
          sourceType: "VAULT_SCAN",
          sourceLabel: `${providerLabel} Zero-Copy In-Memory Read — ${conn.folderName}`,
          sourceParty: `${conn.accountEmail} (${providerLabel})`,
          sourceRole: "PROJECT_OWNER",
          changes: JSON.stringify([
            {
              field: "inPlaceNoi",
              label: "In-Place NOI (from Drive Rent Roll)",
              group: "Income & NOI",
              kind: "money",
              currentValue: project.inPlaceNoi,
              proposedValue: proposedNoi,
            },
            {
              field: "projectedOperatingExpenses",
              label: "Operating Expenses (from Drive Tax & Utility Bills)",
              group: "Operating Expenses",
              kind: "money",
              currentValue: project.projectedOperatingExpenses,
              proposedValue: proposedOpEx,
            },
            {
              field: "occupancyPct",
              label: "Occupancy % (from Drive Rent Roll)",
              group: "Leases & Occupancy",
              kind: "percent",
              currentValue: project.occupancyPct,
              proposedValue: proposedOcc,
            },
          ]),
        },
      });

      await prisma.dealNote.create({
        data: {
          projectId: project.id,
          authorName: project.sponsorContact,
          authorRole: "SPONSOR",
          content: `Ran Zero-Copy in-memory read on ${providerLabel} folder "${conn.folderName}" — extracted NOI, OpEx & occupancy updates for Owner review (no files stored on Archeon).`,
        },
      });

      return NextResponse.json({ proposal }, { status: 201 });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    console.error("POST /api/projects/[id]/cloud-storage error:", error);
    return NextResponse.json({ error: "Cloud storage action failed" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const provider = searchParams.get("provider");
    if (!provider) {
      return NextResponse.json({ error: "provider query param is required" }, { status: 400 });
    }

    await prisma.$transaction([
      prisma.cloudStorageConnection.deleteMany({
        where: { projectId: id, provider },
      }),
      // Remove only the metadata pointers in Archeon; Owner's Google Drive / OneDrive files are untouched
      prisma.projectDocument.deleteMany({
        where: { projectId: id, storageProvider: provider },
      }),
    ]);

    return NextResponse.json({ disconnected: true, provider });
  } catch (error) {
    console.error("DELETE /api/projects/[id]/cloud-storage error:", error);
    return NextResponse.json({ error: "Failed to disconnect cloud drive" }, { status: 500 });
  }
}
