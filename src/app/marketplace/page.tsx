import { redirect } from "next/navigation";

export default async function MarketplaceRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const params = await searchParams;
  const viewSuffix = params?.view ? `&view=${encodeURIComponent(params.view)}` : "";
  redirect(`/consultants?tab=browse${viewSuffix}`);
}
