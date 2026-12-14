'use client'
import {createContext,useContext,useEffect,useState,useRef,useCallback,type ReactNode} from 'react'
import {usePathname} from 'next/navigation'
import {Flame,Trophy,X} from 'lucide-react'
import {useAccount} from '@/hooks/use-account'
import {getBrowserClient} from '@/lib/supabase/client'
import {Modal} from './modal'

const rewards=[
 [0,'classic','Clássico'],[5,'bronze','Bronze'],[10,'chrome','Cromado'],
 [20,'metal','Metálico'],[50,'prism','Holográfico'],[100,'gold','Dourado']
] as const
type RecordData={owner_id:string;best:number;streak:number;badges:string[];earned:string[];finish:string}
type Win={keys:string[];file?:File;name?:string}
type Visit={owner:string;name?:string;file?:File}
export function recordProgress(detail:Visit){
 window.dispatchEvent(new CustomEvent('coollects:progress',{detail}))
}
function label(key:string){
 if(key==='items-1')return 'O começo de tudo'
 if(key==='follower')return 'Primeiro seguidor'
 if(key==='like')return 'Primeira curtida'
 if(key==='story')return 'Primeira história'
 if(key==='collection')return 'Primeira coleção'
 const [type,count]=key.split('-')
 return count+(type==='days'?' dias seguidos':' peças no acervo')
}
const Context=createContext<{finish:string;data:RecordData|null;choose:(id:string)=>Promise<boolean>}>({
 finish:'classic',data:null,choose:async()=>false
})
export const useJourney=()=>useContext(Context)
export function Journey({children}:{children:ReactNode}){
 const {user}=useAccount()
 const path=usePathname()
 const uid=user?.id
 const [data,setData]=useState<RecordData|null>(null)
 const [win,setWin]=useState<Win|null>(null)
 const [image,setImage]=useState("")
 useEffect(()=>{
  if(!win?.file){setImage("");return}
  const url=URL.createObjectURL(win.file);setImage(url)
  return()=>URL.revokeObjectURL(url)
 },[win])
 const [muted,setMuted]=useState(false)
 const pending=useRef<Win|null>(null)
 const current=useRef(uid)
 current.current=uid
 const visit=useCallback(async(finish?:string,detail?:Visit)=>{
  const db=getBrowserClient()
  if(!uid||!db)return false
  try{
   const {data:row,error}=await db.rpc('visit_collector',{p_finish:finish||null})
   if(error||!row||row.owner_id!==uid||current.current!==uid||!Array.isArray(row.earned))return false
   setData(row)
   if(row.earned.length){
    const next:Win={keys:row.earned,file:detail?.file,name:detail?.name}
    if(detail?.name)pending.current=next
    else setWin(next)
   }
   return true
  }catch{return false}
 },[uid])
 useEffect(()=>{
  setWin(null);pending.current=null;setData(null)
  if(!uid)return
  try{setMuted(localStorage.getItem('quiet:'+uid)==='1')}catch{}
  let last=0
  function check(){
   if(document.hidden||Date.now()-last<60000)return
   last=Date.now();void visit()
  }
  function saved(e:Event){
   const detail=(e as CustomEvent<Visit>).detail
   if(detail.owner!==uid)return
   void visit(undefined,detail).then(()=>{
    if(pending.current&&location.pathname.startsWith('/item/')){
     setWin(pending.current);pending.current=null
    }
   })
  }
  function resume(){setMuted(false);setWin(null)}
  window.addEventListener('coollects:resume',resume)
  check()
  document.addEventListener('visibilitychange',check)
  window.addEventListener('coollects:progress',saved)
  return()=>{
   window.removeEventListener('coollects:resume',resume)
   document.removeEventListener('visibilitychange',check)
   window.removeEventListener('coollects:progress',saved)
  }
 },[uid,visit])
 useEffect(()=>{
  if(path.startsWith('/item/')&&pending.current){setWin(pending.current);pending.current=null}
 },[path])
 const active=data&&data.owner_id===uid?data:null
 return <Context.Provider value={{finish:active?.finish||'classic',data:active,choose:visit}}>
  {children}
  {win&&active&&!muted&&<Modal label="Conquista desbloqueada" className="focus-room" onClose={()=>setWin(null)}>
   <section className="win-panel">
    <button className="win-close" aria-label="Fechar conquista" onClick={()=>setWin(null)}><X/></button>
    <div className="win-art">{image?<img alt={win.name||'Miniatura'} src={image}/>:<Trophy size={80}/>}</div>
    <strong>CONQUISTA DESBLOQUEADA</strong>
    <h2>{win.keys.includes('items-1')?'Toda grande coleção começa com uma peça.':label(win.keys[0])}</h2>
    {win.name&&<p>{win.name}</p>}
    <p>{(win.keys.includes('items-1')?win.keys:win.keys.slice(1)).map(label).join(' · ')}</p>
    <button className="win-go" onClick={()=>setWin(null)}>{win.name?'Ver minha peça':'Continuar'}</button>
    <button onClick={()=>{try{localStorage.setItem('quiet:'+uid,'1')}catch{}setMuted(true);setWin(null)}}>Silenciar celebrações neste aparelho</button>
   </section>
  </Modal>}
 </Context.Provider>
}
export function Achievements(){
 const {data,choose}=useJourney()
 const [status,message]=useState('')
 const [busy,setBusy]=useState(false)
 if(!data)return null
 const next=rewards.find(([n])=>n>data.streak)?.[0]||100
 return <details className="awards">
  <summary><Flame size={18}/> {data.streak} {data.streak===1?'dia':'dias'} · Minhas conquistas</summary>
  <p>Recorde de {data.best} dias · horário de Brasília</p>
  <progress aria-label="Sequência de acessos" value={Math.min(next,data.streak)} max={next}/>
  <p>{data.badges.map(label).join(' · ')||'Volte amanhã para continuar a sequência.'}</p>
  <strong>Acabamento no HiperFoco</strong>
  <div>{rewards.map(([days,id,name])=><button key={id} disabled={busy||data.best<days} aria-pressed={id===data.finish} onClick={async()=>{
   setBusy(true);message(await choose(id)?'Acabamento atualizado.':'Não foi possível salvar. Tente novamente.');setBusy(false)
  }}>{name}{days?' · '+days+' dias':''}</button>)}</div>
  <button onClick={()=>{
   try{localStorage.removeItem('quiet:'+data.owner_id);window.dispatchEvent(new Event('coollects:resume'));message('Celebrações ativadas.')}catch{message('Preferência indisponível.')}
  }}>Reativar celebrações</button>
  <small role="status">{status}</small>
 </details>
}
