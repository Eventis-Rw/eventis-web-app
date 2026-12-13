import { Live } from "@/app/web/live";
export default async function Page({
  params,
}: {
  params: Promise<{ parts?: string[] }>;
}) {
  const { parts = [] } = await params;
  return <Live id={parts[0]} />;
}
