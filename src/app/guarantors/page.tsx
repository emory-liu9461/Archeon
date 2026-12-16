import { prisma } from "@/lib/prisma";
import {
  GuarantorsHubClient,
  type GuarantorWithProjects,
} from "@/components/GuarantorsHubClient";

export const dynamic = "force-dynamic";

export default async function GuarantorsPage() {
  const [guarantors, projects] = await Promise.all([
    prisma.guarantorProfile.findMany({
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
    }),
    prisma.project.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        city: true,
        region: true,
        loanAmount: true,
      },
    }),
  ]);

  const serialized: GuarantorWithProjects[] = JSON.parse(JSON.stringify(guarantors));

  return <GuarantorsHubClient initialGuarantors={serialized} projects={projects} />;
}
