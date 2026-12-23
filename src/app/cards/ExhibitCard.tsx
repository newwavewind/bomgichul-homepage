"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type catalog from "@/data/cards.json";
import { luckFor, today } from "./fortune";
import "./exhibit.css";
import {startCoinScratch} from "./coinAudio";

type Card = (typeof catalog)[number];
const ranks = ["일반","희귀","영웅","전설","시크릿"];
const elements=['새싹','햇살','물결','별빛','꽃잎']
const editions=['잎맥 무늬','은빛 물결','로즈 포일','황금 각인','오로라 프리즘']
const colors=[['#194632','#61ab58','#eaff97'],['#813923','#fd9353','#fff5b1'],['#104865','#2bafba','#ccfff0'],['#172457','#675eb7','#ffafda'],['#751e43','#de6992','#ffe1b8']]
const foils=['#e9d3a6','#abe3fe','#ffaf97','#ffda61','#ffcaec']
function Medal({index}: {index: number}) {
 return <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
 <circle cx="24" cy="24" r="22" fill="var(--deep)" stroke="var(--metal)" strokeWidth="2"/>
 <path fill="var(--metal)" d={[
 'M22 36Q2 22 11 11Q26 12 21 28Q21 10 38 10Q39 26 25 28L25 36Z',
 'M24 6L29 15L39 12L35 22L42 30L31 31L24 41L18 31L6 30L14 22L9 12L19 15Z',
 'M24 6C22 13 11 22 11 28A13 13 0 1 0 37 28C37 21 27 12 24 6Z',
 'M24 4L29 18L43 24L29 29L24 44L18 29L5 24L18 18Z',
 'M24 15C14 -1 4 17 16 22Q0 33 21 34Q25 47 30 32Q48 31 32 20Q42 1 24 15Z'
 ][index]}/>
 <circle cx="24" cy="24" r="3.5" fill="#fffdf1"/></svg>
}
function LuckyNote({friend}: {friend: number}) {
 const [day,update]=useState(()=>today())
 useEffect(()=>{
  let timeout: ReturnType<typeof setTimeout>
  const refresh=()=>{
   clearTimeout(timeout)
   const now=Date.now(), date=today(now)
   update(date)
   timeout=setTimeout(refresh,Date.parse(date+'T00:00:00+09:00')+86400050-now)
  }
  refresh()
  document.addEventListener('visibilitychange',refresh)
  return ()=>{clearTimeout(timeout);document.removeEventListener('visibilitychange',refresh)}
 },[])
 const lucky=luckFor(day,friend)
 return <span className="gc-luck">
   <span>{Number(day.slice(5,7))}월 {Number(day.slice(8))}일　✦　오늘의 운세</span>
   <strong>{lucky.text}</strong>
   <span>행운의 색 <i style={{backgroundColor:lucky.ink}}/>{lucky.color}</span>
 </span>
}
function paint(c:HTMLCanvasElement){
 const g=c.getContext('2d')
 if(!g)return
 const grad=g.createLinearGradient(0,0,c.width,130)
 ;['#a89770','#fff4ca','#c2a46d','#ffedb3','#b39261'].forEach((color,i)=>grad.addColorStop(i/4,color))
 g.globalCompositeOperation='source-over'
 g.fillStyle=grad;g.fillRect(0,0,c.width,c.height)
 g.fillStyle='#83502745'
 for(let i=0;i<6000;i++)g.fillRect(Math.random()*c.width,Math.random()*c.height,1.6,1.6)
 g.textAlign='center';g.font='bold 15px serif'
 for(let x=0;x<=c.width;x+=43)for(let y=0;y<c.height;y+=31)g.fillText('✦',x+(y%2)*21,y)
 g.fillStyle='#563418';g.font='800 31px sans-serif'
 g.fillText('동전으로 문질러 보세요',320,126)
}

export type Memory = [string, string, string, string];
function Scratch({note}: {note:Memory}) {
 const [subject,title,body,src]=note
 const ref=src?.replace(/-Q(\d+)$/, ' $1번').replaceAll('-',' · ')
 const canvas=useRef<HTMLCanvasElement>(null),path=useRef<{x:number;y:number}|null>(null),covered=useRef(new Set())

 const audio = useRef<ReturnType<typeof startCoinScratch>>(undefined)
 function endStroke() {
   path.current = null
   audio.current?.stop()
   audio.current = undefined
 }
 useLayoutEffect(() => {
   window.addEventListener('blur', endStroke)
   document.addEventListener('visibilitychange', endStroke)
   return () => {
     window.removeEventListener('blur', endStroke)
     document.removeEventListener('visibilitychange', endStroke)
     endStroke()
   }
 }, [])
 const [shown,reveal]=useState(false)
 useLayoutEffect(()=>{
   if(!shown && canvas.current){paint(canvas.current);covered.current.clear()}
 },[shown])
 function scratch(e:PointerEvent<HTMLCanvasElement>){
  e.stopPropagation()
  const c=e.currentTarget,box=c.getBoundingClientRect(),g=c.getContext('2d')
  if(!g){endStroke();return reveal(true)}
  const x=(e.clientX-box.left)*640/box.width,y=(e.clientY-box.top)*228/box.height
  const prev=path.current||{x,y}
  if (path.current) audio.current?.rub(Math.hypot(x-prev.x,y-prev.y))
  g.globalCompositeOperation='destination-out'
  g.lineWidth=84;g.lineCap='round'
  g.beginPath();g.moveTo(prev.x,prev.y);g.lineTo(x+.01,y);g.stroke()
  const steps=Math.ceil(Math.hypot(x-prev.x,y-prev.y)/16)||1
  for(let i=0;i<=steps;i++){
    const col=Math.floor((prev.x+(x-prev.x)*i/steps)/32),r=Math.floor((prev.y+(y-prev.y)*i/steps)/32)
    for(let j=col-1;j<=col+1;j++)for(let k=r-1;k<=r+1;k++)
     if(j>=0&&j<20&&k>=0&&k<7)covered.current.add(j+20*k)
  }
  path.current={x,y}
  c.parentElement?.style.setProperty('--coin-x',Math.min(96,Math.max(4,x/6.4))+'%')
  c.parentElement?.style.setProperty('--coin-y',Math.min(92,Math.max(8,y/2.28))+'%')
  if(covered.current.size>=74){endStroke();reveal(true)}
 }
 return <span className="mf-wrap" onPointerDown={e=>e.stopPropagation()} onPointerMove={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
 <span className="mf-title">{subject} · 핵심 암기
 <button type="button" onClick={()=>reveal(!shown)}>{shown?'다시 가리기':'바로 보기'}</button></span>
 <span className="mf-foil">
 <span aria-live="polite" aria-hidden={!shown}><em>{title}</em>{body}{ref&&<small>{ref}</small>}</span>
 {!shown&&<><canvas width="640" height="228" ref={canvas} aria-hidden="true"
 onPointerDown={e=>{if(!e.isPrimary || e.button !== 0)return
    endStroke()
    e.currentTarget.setPointerCapture(e.pointerId)
    audio.current = startCoinScratch()
    scratch(e)}}
 onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))scratch(e)}}
 onPointerUp={endStroke} onPointerCancel={endStroke} onLostPointerCapture={endStroke}/><i aria-hidden="true"/></>}
 </span></span>
}

function picture(card: Card): CSSProperties {
  const n = Number(card.no);
  if ([2, 3, 4, 15, 130, 154].includes(n)) {
    return { backgroundImage: `url(/cards/full-${card.no}.webp?v=portrait1)`, backgroundSize: "contain", backgroundPosition: "center" };
  }
  const idx = (n - 1 - card.rank) / 5;
  const pos = card.rank === 4 && idx >= 21 && idx <= 24 ? idx + 1 : idx;
  const sheet = (card.rank === 2 ? "voyage" : "r" + card.rank) + "-" + (Math.floor(pos / 9) + 1);
  return {
    backgroundImage: `url(/cards/${sheet}.webp?v=portrait1)`,
    backgroundSize: "300% auto",
    backgroundPosition: `${pos % 3 * 50}% ${Math.floor(pos / 3) % 3 * 50}%`,
  };
}

// This is the public face. Album serials, acquisition dates and private study history stay in the app.
function Face({card, detail = false, back = false, memory}: {
  card: Card; detail?: boolean; back?: boolean; memory?: Memory;
}) {
  const { name, no, rank } = card;
  const [place, skill, story, element] = card.text;
  const e = Number(element);
  const [deep, mid, glow] = colors[e];
  const ink = { "--deep": deep, "--mid": mid, "--glow": glow, "--metal": foils[rank] } as CSSProperties;
  return (
    <span className={`gc-frame gc-r${rank}${detail ? " gc-detail" : ""}`} style={ink}>
      <span className={`gc-inside${back ? " gc-back" : ""}`}>
        <span className="gc-portrait" aria-hidden="true"><span className="gc-subject" style={picture(card)} /></span>
        <span className="gc-brow">
          <Medal index={e} /><span>{ranks[rank]}</span><small>{detail && "NO. "}{no}</small>
        </span>
        {back ? (
          <span className="gc-record">
            <LuckyNote friend={Math.floor((Number(no)-1)/5)} />
            {memory && <Scratch note={memory} />}
            <span>{place} · {elements[e]} 속성</span>
            <span>{editions[rank]} · {name}</span>
          </span>
        ) : (
          <>
            <span className="gc-foil" aria-hidden="true" />
            {detail && <span className="gc-dust" aria-hidden="true">
              {Array.from({length:3+rank},(_,i)=><i key={i} style={{
                left:(i%2?91-i%5*3:6+i%5*3)+"%", top:(7+(i*37)%65)+"%",
                animationDelay:-i*.477+"s", width:(i%3+1)*.86+"cqw",
              }}/>)}
            </span>}
            <span className="gc-name">{name}<small>{"✦".repeat(rank + 1)}</small></span>
            {detail && <span className="gc-lore">
              <strong>{skill}<small>{elements[e]} · {place}</small></strong>
              <span>{story}</span>
            </span>}
          </>
        )}
        <span className="gc-footer">BOM FRIENDS<b>{no} / 270</b></span>
      </span>
    </span>
  );
}

function tilt(event: PointerEvent<HTMLElement>) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const el = event.currentTarget;
  const bounds = el.getBoundingClientRect();
  const x = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
  const y = Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height));
  el.style.setProperty("--gx", x * 100 + "%");
  el.style.setProperty("--gy", y * 100 + "%");
  el.style.setProperty("--tx", (x - .5) * 4 + "cqw");
  el.style.setProperty("--ty", (y - .5) * 4 + "cqw");
  el.style.setProperty("--tilt", `rotateY(${(x-.5)*33}deg) rotateX(${(.5-y)*29}deg)`);
}
function level(event: PointerEvent<HTMLElement>) {
  for (const key of ["tilt","gx","gy","tx","ty"]) event.currentTarget.style.removeProperty("--"+key);
}
export function CardPreview({card}: {card: Card}) {
  return <span className="wall-collectible" onPointerMove={tilt} onPointerLeave={level}
    onPointerUp={level} onPointerCancel={level}>
    <Face card={card} />
  </span>;
}

export function ExhibitCard({card, memory}: {card: Card; memory?: Memory}) {
  const [back, flip] = useState(false);
  const start = useRef<{x:number; y:number} | null>(null);
  const moved = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  return <div className="wall-show">
    <div className="wall-edition">✦　{editions[card.rank]}　✦</div>
    {back ? (
      <div className="wall-collectible" role="group" aria-label={card.name+" 카드 뒷면"}>
        <Face card={card} detail back memory={memory} />
      </div>
    ) : (
      <button type="button" className="wall-collectible" aria-label={card.name+" 카드 뒤집기"}
        onPointerDown={e=>{
          if (!e.isPrimary) return;
          start.current = {x:e.clientX,y:e.clientY};
          moved.current = false;
          e.currentTarget.setPointerCapture(e.pointerId);
          tilt(e);
        }}
        onPointerMove={e=>{
          const point = start.current;
          if (point && Math.hypot(e.clientX-point.x,e.clientY-point.y)>6) moved.current=true;
          tilt(e);
        }}
        onPointerLeave={level}
        onPointerUp={e=>{start.current=null;level(e)}}
        onPointerCancel={e=>{start.current=null;level(e)}}
        onClick={e=>{
          if (!moved.current || e.detail === 0) {
            flip(true);
            toggle.current?.focus({preventScroll:true});
          }
        }}>
        <Face card={card} detail />
      </button>
    )}
    <div className="wall-card-controls">
      <button type="button" ref={toggle} onClick={()=>flip(v=>!v)}>{back?"앞면 보기":"오늘의 운세"}</button>
      <button type="button" onClick={()=>dialog.current?.showModal()}>전체 그림 보기</button>
    </div>
    <dialog ref={dialog} aria-label={card.name+" 원화"} className="wall-original" onClick={()=>dialog.current?.close()}>
      <button type="button" aria-label="원화 닫기">
        <span role="img" aria-label={card.name} style={picture(card)} />
        카드로 돌아가기
      </button>
    </dialog>
  </div>;
}
