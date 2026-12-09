import { Organiser } from "@/app/web/organiser";
export default async function Page({
  params,
}: {
  params: Promise<{ parts?: string[] }>;
}) {
  const { parts = [] } = await params;
  return <Organiser section={parts[0]} id={parts[1]} />;
}
