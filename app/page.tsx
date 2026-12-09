import { Feed } from "@/app/web/events";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}) {
  const p = await searchParams;
  return (
    <Feed
      query={p.q}
      category={p.category}
      page={Math.max(1, parseInt(p.page || "1", 10) || 1)}
      search={false}
    />
  );
}
