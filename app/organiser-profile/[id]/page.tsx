import { OrganiserProfile } from "@/app/web/community";
export default async function Page({params}:{params:Promise<{id:string}>}) {const {id}=await params;return <OrganiserProfile id={id}/>;}
