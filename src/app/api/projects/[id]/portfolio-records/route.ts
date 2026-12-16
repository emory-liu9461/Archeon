import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, isPropertyManagerProvider } from "@/lib/auth";
import { formatCategoryNames, getAutoRoutedCategories } from "@/lib/interparty-routing";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const records = await prisma.portfolioRecord.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ records });
  } catch (error) {
    console.error("GET /api/projects/[id]/portfolio-records error:", error);
    return NextResponse.json({ error: "Failed to fetch portfolio records" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const contentType = req.headers.get("content-type") || "";
    let recordType = "LEASE";
    let title = "";
    let counterparty = "";
    let amountMonthly: number | null = null;
    let amountAnnual: number | null = null;
    let areaSqFt: number | null = null;
    let startDate: Date | null = null;
    let endDate: Date | null = null;
    let status = "ACTIVE";
    let uploadedBy = project.propertyManagerContact || project.sponsorContact;
    let uploadedByRole = "PROPERTY_MANAGER";
    let sharedWithCategories: string[] = [];
    let notes: string | null = null;
    let fileName: string | null = null;
    let fileUrl: string | null = null;
    let mirrorToVault = true;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      recordType = String(formData.get("recordType") || "LEASE");
      title = String(formData.get("title") || "").trim();
      counterparty = String(formData.get("counterparty") || "").trim();
      const mRaw = formData.get("amountMonthly");
      const aRaw = formData.get("amountAnnual");
      const sfRaw = formData.get("areaSqFt");
      if (mRaw && Number(mRaw) > 0) amountMonthly = Number(mRaw);
      if (aRaw && Number(aRaw) > 0) amountAnnual = Number(aRaw);
      if (!amountAnnual && amountMonthly) amountAnnual = amountMonthly * 12;
      if (!amountMonthly && amountAnnual) amountMonthly = Math.round(amountAnnual / 12);
      if (sfRaw && Number(sfRaw) > 0) areaSqFt = Math.round(Number(sfRaw));
      const sd = formData.get("startDate");
      const ed = formData.get("endDate");
      if (typeof sd === "string" && sd) startDate = new Date(sd);
      if (typeof ed === "string" && ed) endDate = new Date(ed);
      status = String(formData.get("status") || (recordType === "LEASE" ? "ACTIVE" : "DUE"));
      uploadedBy = String(formData.get("uploadedBy") || uploadedBy);
      uploadedByRole = String(formData.get("uploadedByRole") || "PROPERTY_MANAGER");
      notes = formData.get("notes") ? String(formData.get("notes")).trim() : null;
      mirrorToVault = formData.get("mirrorToVault") !== "false";

      const catsRaw = formData.get("sharedWithCategories");
      if (typeof catsRaw === "string" && catsRaw.trim()) {
        try {
          const parsed = JSON.parse(catsRaw);
          if (Array.isArray(parsed)) sharedWithCategories = parsed.map(String);
        } catch {
          sharedWithCategories = catsRaw.split(",").map((s) => s.trim()).filter(Boolean);
        }
      }

      const file = formData.get("file");
      if (file && file instanceof File && file.size > 0) {
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const uniqueName = `${Date.now()}-${safeName}`;
        const uploadDir = path.join(process.cwd(), "public", "uploads", projectId);
        await mkdir(uploadDir, { recursive: true });
        await writeFile(path.join(uploadDir, uniqueName), buffer);
        fileName = file.name;
        fileUrl = `/uploads/${projectId}/${uniqueName}`;
      }
    } else {
      const body = await req.json();
      recordType = String(body.recordType || "LEASE");
      title = String(body.title || "").trim();
      counterparty = String(body.counterparty || "").trim();
      if (body.amountMonthly) amountMonthly = Number(body.amountMonthly);
      if (body.amountAnnual) amountAnnual = Number(body.amountAnnual);
      if (!amountAnnual && amountMonthly) amountAnnual = amountMonthly * 12;
      if (!amountMonthly && amountAnnual) amountMonthly = Math.round(amountAnnual / 12);
      if (body.areaSqFt) areaSqFt = Math.round(Number(body.areaSqFt));
      if (body.startDate) startDate = new Date(body.startDate);
      if (body.endDate) endDate = new Date(body.endDate);
      status = String(body.status || (recordType === "LEASE" ? "ACTIVE" : "DUE"));
      uploadedBy = String(body.uploadedBy || uploadedBy);
      uploadedByRole = String(body.uploadedByRole || "PROPERTY_MANAGER");
      notes = body.notes ? String(body.notes).trim() : null;
      fileName = body.fileName ? String(body.fileName) : null;
      fileUrl = body.fileUrl ? String(body.fileUrl) : null;
      mirrorToVault = body.mirrorToVault !== false;
      if (Array.isArray(body.sharedWithCategories)) {
        sharedWithCategories = body.sharedWithCategories.map(String);
      }
    }

    if (uploadedByRole === "PROPERTY_MANAGER") {
      const currentUser = await getCurrentUser();
      if (!isPropertyManagerProvider(currentUser)) {
        return NextResponse.json(
          {
            error:
              "Only signed-in Service Providers registered as a Property Manager can upload leases or bills on behalf of an owner.",
          },
          { status: 403 }
        );
      }
      if (!project.allowPmUploads) {
        return NextResponse.json(
          {
            error:
              "The Property Owner has currently disabled Property Manager uploads for this property.",
          },
          { status: 403 }
        );
      }
    }

    if (!title || !counterparty) {
      return NextResponse.json(
        { error: "Title and tenant/vendor counterparty are required." },
        { status: 400 }
      );
    }

    const docType = recordType === "LEASE" ? "LEASES_ESTOPPELS" : "OPERATING_BILLS";
    if (sharedWithCategories.length === 0) {
      sharedWithCategories =
        recordType === "LEASE"
          ? ["LENDER", "LEGAL_COUNSEL", "APPRAISER"]
          : ["LENDER", "APPRAISER", "TAX_ADVISOR", "ENGINEERING_PCA"];
    }

    const record = await prisma.portfolioRecord.create({
      data: {
        projectId,
        recordType,
        title,
        counterparty,
        amountMonthly,
        amountAnnual,
        areaSqFt,
        startDate,
        endDate,
        status,
        fileName,
        fileUrl,
        uploadedBy,
        uploadedByRole,
        sharedWithCategories: JSON.stringify(sharedWithCategories),
        notes,
      },
    });

    // Mirror lease or operating bill into the ProjectDocument vault + auto-route to Lender/Appraiser/Tax
    let mirroredDoc = null;
    if (mirrorToVault) {
      const autoRouted = project.autoRouteDeliverables
        ? getAutoRoutedCategories(docType, "PROPERTY_MANAGER")
        : [];
      const mergedCats = Array.from(new Set([...sharedWithCategories, ...autoRouted]));
      const amountText = amountAnnual
        ? `CA$${amountAnnual.toLocaleString("en-CA")}/yr`
        : amountMonthly
          ? `CA$${amountMonthly.toLocaleString("en-CA")}/mo`
          : "";
      const summaryData = [
        `${recordType === "LEASE" ? "Lease" : "Operating Bill"} — ${counterparty}`,
        amountText,
        areaSqFt ? `${areaSqFt.toLocaleString("en-CA")} SF` : "",
        notes || "",
      ]
        .filter(Boolean)
        .join(" · ");

      mirroredDoc = await prisma.projectDocument.create({
        data: {
          projectId,
          docType,
          title,
          status: "VERIFIED",
          summaryData,
          fileName,
          fileUrl,
          relevantCategories: JSON.stringify(mergedCats),
          shareWithInvited: project.defaultFileAccess !== "OWNER_ONLY",
          accessScope: project.defaultFileAccess || "DISCIPLINE_SCOPED",
          allowDownload: true,
          allowInterPartyForward: true,
          uploadedBy: `${uploadedBy} (${uploadedByRole === "PROPERTY_MANAGER" ? "Property Manager" : "Owner"})`,
          uploadedByRole,
          sourceCategory: uploadedByRole === "PROPERTY_MANAGER" ? "PROPERTY_MANAGER" : null,
          autoRoutedTo: JSON.stringify(autoRouted),
        },
      });

      if (autoRouted.length > 0 && project.defaultFileAccess !== "OWNER_ONLY") {
        await prisma.interPartyRequest.create({
          data: {
            projectId,
            requestType: "DELIVERABLE_HANDOFF",
            fromRole: uploadedByRole,
            fromCategory: uploadedByRole === "PROPERTY_MANAGER" ? "PROPERTY_MANAGER" : null,
            fromName: uploadedBy,
            toRole: "SERVICE_PROVIDER",
            toCategory: autoRouted[0],
            toName: formatCategoryNames(autoRouted),
            subject: `Auto-Routed ${recordType === "LEASE" ? "Lease" : "Operating Bill"}: ${title}`,
            details: summaryData,
            requestedDocType: docType,
            status: "FULFILLED",
            linkedDocumentId: mirroredDoc.id,
            autoRoutedCategories: JSON.stringify(autoRouted),
          },
        });
      }
    }

    await prisma.dealNote.create({
      data: {
        projectId,
        authorName: uploadedBy,
        authorRole: uploadedByRole === "PROPERTY_MANAGER" ? "PROPERTY_MANAGER" : "SPONSOR",
        content: `Uploaded ${recordType === "LEASE" ? "lease" : "operating bill"} "${title}" (${counterparty}) on behalf of ${project.sponsorName}.`,
      },
    });

    return NextResponse.json({ record, mirroredDoc }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/portfolio-records error:", error);
    return NextResponse.json({ error: "Failed to save portfolio record" }, { status: 500 });
  }
}
