import { Love } from "@/app/web/love";
export default async function Page({
  params,
}: {
  params: Promise<{ parts?: string[] }>;
}) {
  const { parts = [] } = await params;
  return <Love section={parts[0]} id={parts[1]} />;
}
