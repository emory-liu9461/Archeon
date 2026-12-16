import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, isPropertyManagerProvider } from "@/lib/auth";
import { SERVICE_CATEGORIES, type ServiceCategory } from "@/lib/constants";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!isPropertyManagerProvider(user)) {
      return NextResponse.json(
        {
          error:
            "The Property Manager workflow is exclusively available to Service Providers signed up as a Property Manager.",
        },
        { status: 403 }
      );
    }

    const projects = await prisma.project.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        requirements: {
          orderBy: { createdAt: "asc" },
          include: {
            invitations: {
              include: { provider: true },
              orderBy: { createdAt: "desc" },
            },
            bids: {
              include: { provider: true },
              orderBy: { createdAt: "desc" },
            },
          },
        },
        documents: {
          where: {
            accessScope: { not: "OWNER_ONLY" },
          },
          orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        },
        portfolioRecords: {
          orderBy: { createdAt: "desc" },
        },
        interPartyRequests: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    const enrichedProjects = projects.map((project) => {
      // Collect every related party across all requirements on this property
      const partyMap = new Map<
        string,
        {
          providerId: string;
          firmName: string;
          category: string;
          categoryLabel: string;
          contactName: string;
          contactTitle: string;
          contactEmail: string;
          hqCity: string;
          hqRegion: string;
          relationshipStatus: "AWARDED" | "SHORTLISTED" | "BID_SUBMITTED" | "INVITED";
          requirementTitle: string;
        }
      >();

      for (const req of project.requirements) {
        const catLabel =
          SERVICE_CATEGORIES[req.category as ServiceCategory]?.shortLabel ?? req.category;

        for (const bid of req.bids) {
          const status =
            bid.status === "AWARDED"
              ? "AWARDED"
              : bid.status === "SHORTLISTED"
                ? "SHORTLISTED"
                : "BID_SUBMITTED";
          const existing = partyMap.get(bid.providerId);
          if (!existing || status === "AWARDED") {
            partyMap.set(bid.providerId, {
              providerId: bid.provider.id,
              firmName: bid.provider.name,
              category: req.category,
              categoryLabel: catLabel,
              contactName: bid.provider.contactName,
              contactTitle: bid.provider.contactTitle,
              contactEmail: bid.provider.contactEmail,
              hqCity: bid.provider.hqCity,
              hqRegion: bid.provider.hqRegion,
              relationshipStatus: status,
              requirementTitle: req.title,
            });
          }
        }

        for (const inv of req.invitations) {
          if (!partyMap.has(inv.providerId)) {
            partyMap.set(inv.providerId, {
              providerId: inv.provider.id,
              firmName: inv.provider.name,
              category: req.category,
              categoryLabel: catLabel,
              contactName: inv.provider.contactName,
              contactTitle: inv.provider.contactTitle,
              contactEmail: inv.provider.contactEmail,
              hqCity: inv.provider.hqCity,
              hqRegion: inv.provider.hqRegion,
              relationshipStatus: "INVITED",
              requirementTitle: req.title,
            });
          }
        }
      }

      const relatedParties = Array.from(partyMap.values()).sort((a, b) => {
        const rank = { AWARDED: 0, SHORTLISTED: 1, BID_SUBMITTED: 2, INVITED: 3 };
        return rank[a.relationshipStatus] - rank[b.relationshipStatus];
      });

      return {
        ...project,
        relatedParties,
      };
    });

    return NextResponse.json({ projects: enrichedProjects });
  } catch (error) {
    console.error("GET /api/property-manager error:", error);
    return NextResponse.json(
      { error: "Failed to load property manager portfolio" },
      { status: 500 }
    );
  }
}
