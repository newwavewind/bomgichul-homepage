"use client";
import {useEffect,useState,useRef,useCallback,Fragment} from "react";
import {CommunityHubNav} from "@/components/community/CommunityHubNav";
import {createClient} from "@/lib/supabase/client";
import catalog from "@/data/cards.json";
import "./gallery.css";

type Entry={id:string;name:string;mine:boolean;time:string};
type Post=Entry & {key:string;likes:number;replies:number;liked:boolean};
type Note=Entry & {body:string;parent:string|null};
type Board={posts:Post[];comments:Note[];more:boolean};
type Card=(typeof catalog)[number];
const ranks=["일반","희귀","영웅","전설","시크릿"];
function Picture({card:c}:{card:Card}){
 const n=Number(c.no),idx=(n-1-c.rank)/5;
 if([4,15,130,154].includes(n))return <span className="wall-art" role="img" aria-label={c.name} style={{aspectRatio:[130,154].includes(n)?"2/3":"5/7",backgroundImage:"url(/cards/full-"+c.no+".webp)",backgroundSize:"contain"}}/>;
 const pos=c.rank===4&&idx>=21&&idx<=24?idx+1:idx;
 const src=(c.rank===2?"voyage":"r"+c.rank)+"-"+(1+Math.floor(pos/9));
 return <span className="wall-art" role="img" aria-label={c.name} style={{backgroundImage:"url(/cards/"+src+".webp)",backgroundPosition:(pos%3*50)+"% "+(Math.floor(pos/3)%3*50)+"%"}}/>;
}
async function request(input:object){
 const token=(await createClient().auth.getSession()).data.session?.access_token;
 const r=await fetch("/api/cards",{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(input)});
 if(r.status===401){location.assign("/login?next="+encodeURIComponent(location.pathname+location.search));throw Error("로그인이 필요해요.")}
 const result=await r.json();
 if(!r.ok)throw Error(result.error||"잠시 후 다시 시도해 주세요.");
 return result;
}
export default function Cards(){
 const [board,set]=useState<Board|null>(null),[id,focus]=useState("");
 const [sort,sortBy]=useState("latest"),[page,turn]=useState(0);
 const [busy,wait]=useState(false),[message,say]=useState("");
 const [text,write]=useState(""),[parent,reply]=useState<Note|null>(null);
 const [sample,select]=useState<Card|null>(null),[logged,login]=useState(false);
 const box=useRef<HTMLTextAreaElement>(null),gen=useRef(0);
 const load=useCallback(async()=>{
  const current=++gen.current;
  try{
   const data=await request({action:"read",id:id||null,sort,mine:sort==="mine",offset:id?0:page*18});
   if(gen.current===current)set(data);
  }catch(e){if(gen.current===current)say(e instanceof Error?e.message:"전시관 연결 오류")}
 },[page,id,sort]);
 useEffect(()=>{
  const nav=()=>{focus(new URLSearchParams(location.search).get("post")||"");write("");reply(null);select(null)};
  nav();window.addEventListener("popstate",nav);
  const {data}=createClient().auth.onAuthStateChange((_,session)=>login(!!session?.user));
  return()=>{window.removeEventListener("popstate",nav);data.subscription.unsubscribe()};
 },[]);
 useEffect(()=>{say("");set(null);void load();return()=>{gen.current++}},[load,logged]);
 function go(to=""){
  focus(to);select(null);write("");reply(null);
  history.pushState(null,"",to?"/cards?post="+to:"/cards");window.scrollTo(0,0);
 }
 async function change(action:string,target:string,extra:Record<string,unknown>={}){
  if(busy)return;
  if(action==="delete"&&!confirm("이 항목과 달린 답글을 삭제할까요?"))return;
  if(action==="block"&&!confirm("이 회원의 전시와 댓글을 숨길까요?"))return;
  wait(true);say("");
  try{
   await request({action,id:target,...extra});
   if(action==="comment"){write("");reply(null)}
   if(action==="report")say("신고를 접수했어요.");
   if((action==="delete"||action==="block")&&extra.kind==="post")go();
   else await load();
  }catch(e){say(e instanceof Error?e.message:"잠시 후 다시 시도해 주세요.")}
  finally{wait(false)}
 }
 function actions(item:Entry,kind:string){
  return <span className="wall-tools">{item.mine?<button onClick={()=>change("delete",item.id,{kind})}>삭제</button>:<>
  <button onClick={()=>change("report",item.id,{kind})}>신고</button>
  <button onClick={()=>change("block",item.id,{kind})}>차단</button></>}</span>
 }
 function note(c:Note){
  return <article key={c.id} className={c.parent?"wall-sub":""}>
   <b>{c.name}</b>{actions(c,"comment")}<p>{c.body}</p>
   {!c.parent&&<button onClick={()=>{reply(c);box.current?.focus()}}>답글 쓰기</button>}</article>
 }
 const current=id?board?.posts[0]:null;
 const card=sample||catalog.find(c=>c.key===current?.key);
 return <main className="wall-page">
 <CommunityHubNav scope="real_estate"/>
 <section className="wall-room">
 <header><small>✦　BOM FRIENDS　 /　01</small>
 <h1>카드 전시관</h1>
 <p>봄기출 앱에서 모은 카드를 전시하고 서로의 수집을 응원해요.</p></header>
 {message&&<p role="status">{message}</p>}
 {(id||sample)?<>
 <button className="wall-pill" onClick={()=>go()}>← 전시 목록</button>
 {card?<div className="wall-view">
 <div><Picture card={card}/></div>
 <section><small>{ranks[card.rank]}　NO. {card.no}</small><h2>{card.name}</h2>
 <h3>{card.text[1]} · {card.text[0]}</h3><p>{card.text[2]}</p>
 {current?<><div className="wall-owner">{current.name} 님의 소장 카드 {actions(current,"post")}</div>
 <button aria-pressed={current.liked} disabled={busy} className="wall-pill" onClick={()=>change("like",id,{on:!current.liked})}>{current.liked?"♥":"♡"} 좋아요 {current.likes}</button>
 <h3>댓글 {current.replies}</h3>
 {board?.comments.filter(c=>!c.parent).map(c=><Fragment key={c.id}>{note(c)}{board.comments.filter(n=>n.parent===c.id).map(note)}</Fragment>)}
 <form onSubmit={e=>{e.preventDefault();void change("comment",id,{body:text,parent:parent?.id})}}>
 {parent&&<button type="button" onClick={()=>reply(null)}>{parent.name} 님에게 답글 · 취소</button>}
 <textarea ref={box} aria-label="댓글" placeholder="카드에 응원을 남겨 주세요" value={text} onChange={e=>write(e.target.value)} maxLength={300}/>
 <button disabled={busy||!text.trim()} className="wall-pill">{parent?"답글 등록":"댓글 등록"}</button></form>
 </>:<p>공식 원화 미리보기</p>}
 </section></div>:<p>{board?"전시를 찾을 수 없어요.":"그림을 불러오고 있어요."}</p>}</>:<>
 <div className="wall-sort">{["latest","popular",...(logged?["mine"]:[])].map((s,i)=><button key={s} aria-pressed={sort===s} className="wall-pill" onClick={()=>{sortBy(s);turn(0)}}>{["최신 전시","인기 전시","내 전시"][i]}</button>)}</div>
 {board?.posts.length?<div className="wall-grid">{board.posts.map(p=>{
  const c=catalog.find(c=>c.key===p.key);
  return c?<button key={p.id} onClick={()=>go(p.id)}><Picture card={c}/><small>{ranks[c.rank]}　{c.no}</small><h2>{c.name}</h2><p>{p.name}</p><span>♡ {p.likes}　댓글 {p.replies}</span></button>:null
 })}</div>:board?<><p>아직 전시한 카드가 없어요. 앱의 소장 카드에서 ‘카드 자랑하기’를 눌러 보세요.</p>
 <h3>시즌 01 · 원화 미리보기</h3><div className="wall-grid wall-preview">{[15,154,130].map(n=><button key={n} onClick={()=>{select(catalog[n-1]);window.scrollTo(0,0)}}><Picture card={catalog[n-1]}/><h2>{catalog[n-1].name}</h2></button>)}</div></>:message?<button onClick={load}>다시 시도</button>:<p>전시를 불러오고 있어요.</p>}
 {!!page&&<button className="wall-pill" onClick={()=>turn(page-1)}>이전</button>}
 {board?.more&&<button className="wall-pill" onClick={()=>turn(page+1)}>다음</button>}
 </>}
 </section></main>
}
