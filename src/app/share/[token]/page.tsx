import { ExternalSharePortalClient } from "@/components/ExternalSharePortalClient";

export const dynamic = "force-dynamic";

export default async function ExternalSharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ExternalSharePortalClient token={token} />;
}
