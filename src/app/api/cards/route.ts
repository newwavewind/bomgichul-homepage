import study from "@/data/cardStudy.json";
import apps from "@/data/cardApps.json";
import cards from "@/data/cards.json";
import {createAdminClient} from "@/lib/supabase/admin";
const uuid=(v:unknown): v is string =>typeof v==="string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);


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
 const fail=(error:string,status=400)=>reply(req,{error},status);
 const db=createAdminClient();
 const auth=req.headers.get("authorization");
 const user=auth?.startsWith("Bearer ")?(await db.auth.getUser(auth.slice(7))).data.user:null;
 const uid=user?.id;
 const b=await req.json().catch(()=>null);
 if(!b || typeof b.action!=="string")return fail("요청을 확인해 주세요.");
 const {id,action}=b;
 if(!uid&&action!=="read"&&action!=="view")return fail("로그인 후 이용해 주세요.",401);
 const posts=()=>db.from("card_exhibits");
 const comments=()=>db.from("card_comments");
 const hearts=()=>db.from("card_hearts");
 const must=<T,>(r:{data:T,error:unknown})=>{if(r.error) throw Error("db");return r.data};
 try{
 if(action==="publish"&&uid){
  if(typeof b.app!=="string"||!Object.hasOwn(apps,b.app)||!cards.some(c=>c.key===b.key))return fail("카드를 확인해 주세요.");
  const row=must(await db.from("bomgichul_review_workspaces").select("payload").eq("user_id",uid).eq("scope",b.app+":card-album-v2").maybeSingle());
  if(!(Number(row?.payload?.cards?.[b.key])>0)||!/^ML1(-[0-9A-F]{4}){4}$/.test(row?.payload?.prints?.[b.key]?.serial||""))return fail("도감 동기화 후 소장 카드만 전시할 수 있어요.",403);
  const post={user_id:uid,app:b.app,card_key:b.key};
  must(await posts().upsert(post,{onConflict:"user_id,app,card_key",ignoreDuplicates:true}));
  const current=must(await posts().select("id,hidden").match(post).single());
  if(!current)return fail("소장 기록을 다시 확인해 주세요.",409);
  return current.hidden?fail("전시가 제한된 카드예요.",403):reply(req,{id:current.id});
 }
 const blocked=uid?must(await db.from("card_blocks").select("blocked_id").eq("user_id",uid))||[]:[];
 const excluded=new Set(blocked.map(v=>v.blocked_id));
 if(id&&!uuid(id))return fail("전시 번호를 확인해 주세요.");
 if(action==="view"){
  if(!uuid(id))return fail("전시 번호를 확인해 주세요.");
  const post=must(await posts().select("user_id").eq("id",id).eq("hidden",false).maybeSingle());
  if(!post||excluded.has(post.user_id))return fail("전시를 찾을 수 없어요.",404);
  const views=must(await db.rpc("record_card_view",{p_id:id}));
  return views==null?fail("전시를 찾을 수 없어요.",404):reply(req,{views});
 }
 if(action==="read"){
  const offset=Number.isSafeInteger(b.offset)&&b.offset>0?b.offset:0;
  let q=db.from("card_wall").select("*");
  if(id)q=q.eq("id",id);
  if(b.mine&&uid)q=q.eq("user_id",uid);
  if(excluded.size)q=q.not("user_id","in","("+[...excluded].join(",")+")");
  if(b.sort==="popular")q=q.order("likes",{ascending:false});
  const list=must(await q.order("created_at",{ascending:false}).order("id").range(offset,offset+18))||[];
  const entries=list.slice(0,18);
  // The exhibit stores the originating app, not the collector’s selected subject.
  // Send only this card’s public study note from the app’s default subject.
  const exhibit=id?entries[0]:null;
  const card=exhibit && cards.find(c=>c.key===exhibit.card_key);
  const memory=card && Object.hasOwn(study,exhibit.app)
    ? study[exhibit.app as keyof typeof study][Number(card.no)-1] : undefined;
  const [liked, thread] = await Promise.all([
    uid && entries.length
      ? hearts().select("post_id").eq("user_id", uid).in("post_id", entries.map(e => e.id)).then(must)
      : Promise.resolve([]),
    id && entries.length
      ? comments().select("user_id,id,parent_id,body,created_at").eq("post_id", id).eq("hidden", false).order("created_at").limit(300).then(must)
      : Promise.resolve([]),
  ]);
  const likedSet = new Set((liked || []).map(l => l.post_id));
  const safeThread = thread || [];
  const users = [...new Set([...entries, ...safeThread].map(e => e.user_id))];
  const people = users.length ? must(await db.from("profiles").select("id,nickname").in("id", users)) || [] : [];
  const peopleById = new Map(people.map(p => [p.id, p.nickname]));
  const author = (v: string) => ({ name: peopleById.get(v) || "봄기출 회원", mine: uid === v });
  return reply(req, {
    more: list.length > 18,
    posts: entries.map(p => ({
      id: p.id, key: p.card_key, app: p.app, memory, views: p.view_count ?? null, likes: p.likes, replies: p.replies, liked: likedSet.has(p.id),
      time: p.created_at, ...author(p.user_id),
    })),
    comments: safeThread.filter(c => !excluded.has(c.user_id)).map(c => ({
      id: c.id, parent: c.parent_id, body: c.body, time: c.created_at, ...author(c.user_id),
    })),
  });
 }
 if(!uid||!uuid(id))return fail("전시 번호를 확인해 주세요.");
 const target=b.kind==="comment"?comments():posts();
 if(action==="delete"){
   const targetUser=must(await target.select("user_id").eq("id",id).maybeSingle())?.user_id;
   if(!targetUser)return fail("삭제된 항목이에요.",404);
   if(targetUser!==uid)return fail("내 글만 삭제할 수 있어요.",403);
   must(await target.delete().match({user_id:uid,id}));
   return reply(req,{ok:true});
 }
 const post=must(await posts().select("user_id").eq("id",id).eq("hidden",false).maybeSingle());
 if(!post||excluded.has(post.user_id))return fail("전시를 찾을 수 없어요.",404);
 if(action==="like"){
  const heart={user_id:uid,post_id:id};
  must(b.on===true?await hearts().upsert(heart):await hearts().delete().match(heart));
 }else if(action==="comment"){
  const body=typeof b.body==="string"?b.body.trim():"";
  if(!body||body.length>300||/(https?:|www\.|카톡문의|오픈채팅|텔레그램|도박|씨발|시발놈|병신|개새끼)/i.test(body))return fail("링크나 부적절한 표현 없이 300자 이내로 작성해 주세요.");
  if(b.parent!=null){
   if(!uuid(b.parent))return fail("댓글 번호를 확인해 주세요.");
   const parent=must(await comments().select("user_id").match({post_id:id,id:b.parent,hidden:false}).is("parent_id",null).maybeSingle());
   if(!parent||excluded.has(parent.user_id))return fail("답글을 달 수 없는 댓글이에요.");
  }
  const recent=must(await comments().select("id").eq("user_id",uid).gte("created_at",new Date(Date.now()-4000).toISOString()).limit(1));
  if(recent?.length)return fail("잠시 후 다시 등록해 주세요.",429);
  must(await comments().insert({body,user_id:uid,parent_id:b.parent||null,post_id:id}));
 }else return fail("요청을 확인해 주세요.");
 return reply(req,{ok:true});
 }catch{return fail("전시관에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.",503)}
}
