import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAutoRoutedCategories } from "@/lib/interparty-routing";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const requests = await prisma.interPartyRequest.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ requests });
  } catch (error) {
    console.error("GET /api/projects/[id]/interparty error:", error);
    return NextResponse.json({ error: "Failed to load inter-party requests" }, { status: 500 });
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

    const body = await req.json();
    const requestType = String(body.requestType || "DOCUMENT_REQUEST");
    const fromRole = String(body.fromRole || "SERVICE_PROVIDER");
    const fromCategory = body.fromCategory ? String(body.fromCategory) : null;
    const fromName = String(body.fromName || "").trim();
    const fromProviderId = body.fromProviderId ? String(body.fromProviderId) : null;

    let toRole = String(body.toRole || "SERVICE_PROVIDER");
    let toCategory = body.toCategory ? String(body.toCategory) : null;
    let toName = String(body.toName || "").trim();
    let toProviderId = body.toProviderId ? String(body.toProviderId) : null;

    const subject = String(body.subject || "").trim();
    const details = String(body.details || "").trim();
    const requestedDocType = body.requestedDocType ? String(body.requestedDocType) : null;

    if (!fromName || !subject || !details) {
      return NextResponse.json(
        { error: "Sender name, subject, and details are required." },
        { status: 400 }
      );
    }

    // Enforce Owner Privacy & Inter-Party Governance rules for provider-to-provider requests/messages
    let status = "OPEN";
    const isProviderToProvider =
      fromRole === "SERVICE_PROVIDER" && toRole === "SERVICE_PROVIDER";

    if (isProviderToProvider) {
      if (requestType === "MESSAGE" && !project.allowInterPartyContact) {
        if (project.partyVisibilityMode === "PM_MEDIATED" && project.propertyManagerName) {
          toRole = "PROPERTY_MANAGER";
          toCategory = "PROPERTY_MANAGER";
          toName = `${project.propertyManagerName} (Mediated)`;
          toProviderId = null;
          status = "ROUTED_VIA_OWNER";
        } else {
          toRole = "PROJECT_OWNER";
          toCategory = null;
          toName = `${project.sponsorName} (Owner Mediated)`;
          toProviderId = null;
          status = "ROUTED_VIA_OWNER";
        }
      } else if (
        requestType === "DOCUMENT_REQUEST" &&
        (!project.allowCrossProviderRequests || project.partyVisibilityMode !== "CONNECTED")
      ) {
        if (project.partyVisibilityMode === "PM_MEDIATED" && project.propertyManagerName) {
          toRole = "PROPERTY_MANAGER";
          toCategory = "PROPERTY_MANAGER";
          toName = `${project.propertyManagerName} (via PM)`;
          toProviderId = null;
          status = "ROUTED_VIA_OWNER";
        } else if (project.partyVisibilityMode === "BLIND") {
          toRole = "PROJECT_OWNER";
          toCategory = null;
          toName = `${project.sponsorName} (Blind Mode Proxy)`;
          toProviderId = null;
          status = "ROUTED_VIA_OWNER";
        } else {
          return NextResponse.json(
            { error: "Owner settings currently restrict direct cross-provider item requests." },
            { status: 403 }
          );
        }
      }
    }

    const autoRouted =
      requestedDocType && project.autoRouteDeliverables
        ? getAutoRoutedCategories(requestedDocType, toCategory)
        : [];

    const created = await prisma.interPartyRequest.create({
      data: {
        projectId,
        requestType,
        fromRole,
        fromCategory,
        fromName,
        fromProviderId,
        toRole,
        toCategory,
        toName: toName || "Project Owner",
        toProviderId,
        subject,
        details,
        requestedDocType,
        status,
        autoRoutedCategories: JSON.stringify(autoRouted),
      },
    });

    await prisma.dealNote.create({
      data: {
        projectId,
        authorName: fromName,
        authorRole:
          fromRole === "PROPERTY_MANAGER"
            ? "PROPERTY_MANAGER"
            : fromRole === "PROJECT_OWNER"
              ? "SPONSOR"
              : "PROVIDER",
        content: `[Inter-Party ${requestType === "MESSAGE" ? "Message" : "Request"}] ${fromName} → ${created.toName}: ${subject}`,
      },
    });

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects/[id]/interparty error:", error);
    return NextResponse.json({ error: "Failed to create inter-party request" }, { status: 500 });
  }
}
