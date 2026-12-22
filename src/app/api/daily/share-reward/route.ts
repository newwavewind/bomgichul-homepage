import apps from "@/data/cardApps.json";
import {createAdminClient} from "@/lib/supabase/admin";
import {createHash} from "node:crypto";

const digest=(text:string)=>createHash("sha256").update(text).digest("hex");
const table="daily_share_rewards";

function reply(req:Request,data:object,status=200){
 const origin=req.headers.get("origin")||"";
 const headers=new Headers({"Cache-Control":"no-store",Vary:"Origin"});
 if(["https://localhost","capacitor://localhost","http://localhost"].includes(origin)||/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)){
   headers.set("Access-Control-Allow-Origin",origin);
   headers.set("Access-Control-Allow-Headers","Content-Type, Authorization");
   headers.set("Access-Control-Allow-Methods","POST, OPTIONS");
 }
 return Response.json(data,{status,headers});
}
export function OPTIONS(req:Request){return reply(req,{})}

export async function POST(req:Request){
 const auth=req.headers.get("authorization")||"";
 const body=await req.json().catch(()=>null);
 if(body?.action!=="receipts"||typeof body.app!=="string"||!Object.hasOwn(apps,body.app))return reply(req,{},400);
 const client=createAdminClient();
 let sender:string;
 if(auth.startsWith("Bearer ")){
  const {data,error}=await client.auth.getUser(auth.slice(7));
  if(error||!data?.user)return reply(req,{},401);
  sender=digest(body.app+":user:"+data.user.id);
 }else{
  if(typeof body.secret!=="string"||!/^[a-f0-9-]{36}$/.test(body.secret))return reply(req,{},401);
  sender=digest(body.app+":guest:"+body.secret);
 }
 const {data,error}=await client.from(table).select("id,reward_day").eq("sender",sender)
  .gte("created_at",new Date(Date.now()-7*86400000).toISOString()).order("created_at",{ascending:false}).limit(1000);
 return error?reply(req,{},503):reply(req,{receipts:data});
}
