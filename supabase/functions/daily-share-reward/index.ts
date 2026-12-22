import {createHash, timingSafeEqual} from 'node:crypto'
const digest=(s:string)=>createHash('sha256').update(s).digest('hex')
const done=(status=204)=>new Response(null,{status})
export async function handle(req:Request,env:(name:string)=>string|undefined,send:typeof fetch){
 const key=env('KAKAO_ADMIN_KEY'), event=req.headers.get('x-kakao-resource-id')
 if(!key)return done(503)
 const hash=(s:string)=>createHash('sha256').update(s).digest()
 if(!event||!timingSafeEqual(hash(req.headers.get('authorization')||''),hash('KakaoAK '+key)))return done(401)
 if(!['GET','POST'].includes(req.method))return done(405)
 const params=req.method==='GET'?new URL(req.url).searchParams:
 req.headers.get('content-type')?.includes('application/json')?new URLSearchParams(await req.json()):new URLSearchParams(await req.text())
 const kind=params.get('CHAT_TYPE'), room=params.get('HASH_CHAT_ID'), sender=params.get('bom_sender')
 const direct=kind==='DirectChat'||kind==='OpenDirectChat'
 if((!direct&&kind!=='MultiChat'&&kind!=='OpenMultiChat')||params.get('IS_SINGLE_CHATROOM')==='true'||
    params.get('TEMPLATE_ID')!=='138107'||!sender||!/^[a-f0-9]{64}$/.test(sender)||!room)return done()
 const api=env('SUPABASE_URL'), service=env('SUPABASE_SERVICE_ROLE_KEY')
 if(!service||!api)return done(503)
 const response=await send(api+'/rest/v1/daily_share_rewards',{
  method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json',Prefer:'return=minimal'},
  body:JSON.stringify({sender,event_id:digest(event),direct_room:direct?digest(sender+'|'+room):null})
 })
 if(response.ok||response.status===409&&(await response.json()).code==='23505')return done()
 return done(503)
}
Deno.serve((req:Request)=>handle(req,Deno.env.get,fetch))
