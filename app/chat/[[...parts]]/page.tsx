import { notFound } from "next/navigation";
import { Chat } from "@/app/web/chat";
import { ChatTools } from "@/app/web/chat-tools";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ parts?: string[] }>;
  searchParams: Promise<{
    id?: string;
    conversationId?: string;
    messageId?: string;
    loveProfileId?: string;
  }>;
}) {
  const [{ parts = [] }, query] = await Promise.all([params, searchParams]);
  const [route, target] = parts;
  if (
    [
      "group-info",
      "forward",
      "contact",
      "edit-contact",
      "share-event",
      "create-poll",
      "groups",
    ].includes(route)
  )
    return <ChatTools mode={route} target={target} query={query} />;
  if (
    route &&
    !["search", "archived", "history"].includes(route) &&
    !/^[\da-f-]{36}$/i.test(route)
  )
    notFound();
  return <Chat id={route} />;
}
