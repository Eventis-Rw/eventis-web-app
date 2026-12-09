import { Login } from "@/app/web/login";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; purpose?: string }>;
}) {
  const q = await searchParams;
  return <Login register={(q.mode || q.purpose) === "register"} />;
}
