import { Invite } from "@/app/web/chat-tools";
export default async function Page({params}:{params:Promise<{token:string}>}){return <Invite token={(await params).token}/>;}
