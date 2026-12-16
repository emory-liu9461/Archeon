import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { ProviderPortalClient } from "@/components/provider/ProviderPortalClient";
import type { SerializedProvider } from "@/components/project/types";

export const dynamic = "force-dynamic";

export default async function ProviderPortalPage() {
  const providers = await prisma.provider.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });

  const serialized: SerializedProvider[] = JSON.parse(JSON.stringify(providers));

  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto p-8 text-sm text-ink-muted">Loading Provider Portal...</div>}>
      <ProviderPortalClient allProviders={serialized} />
    </Suspense>
  );
}
