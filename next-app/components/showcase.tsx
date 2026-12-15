'use client'
import {useEffect,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,Pause,Play} from 'lucide-react'
import {CollectibleCard} from './collectible-card'
import {HyperFocus,startMotion} from './hyperfocus'
import type {ItemRow} from '@/lib/catalog'
import Link from 'next/link'

type Exhibit=ItemRow&{photo:string;author?:{username:string;display_name:string}}
// Original illustrations for a new or offline community. Never imply live activity.
function sample(name:string,paint:string,roof:number):Exhibit{
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
 <defs><linearGradient id="p" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".24" stop-color="${paint}"/><stop offset="1" stop-color="#201337"/></linearGradient></defs>
 <rect width="400" height="400" fill="${paint}"/><circle cx="209" cy="204" r="143" fill="#fff" opacity=".32"/>
 <path d="M0 310L400 40V85L0 355Z" fill="white" opacity=".35"/>
 <ellipse cx="198" cy="271" rx="180" ry="18" opacity=".22"/>
 <g stroke="#201337" stroke-width="5" stroke-linejoin="round">
 <path d="M29 239L35 202L99 191L147 ${roof}H232L293 196L356 210L378 240L367 254H34Z" fill="url(#p)"/>
 <path d="M122 192L154 ${roof+9}H228L274 194Z" fill="#31215e"/><path d="M185 ${roof+9}L184 194" stroke="${paint}" stroke-width="10"/>
 <path d="M40 221H350" stroke="white" stroke-width="8"/><path d="M335 211L357 216L366 228H343Z" fill="#ffe79b"/>
 ${[99,301].map(x=>`<circle cx="${x}" cy="247" r="34" fill="#17142f"/><circle cx="${x}" cy="247" r="21" fill="#eee"/><circle cx="${x}" cy="247" r="9" fill="${paint}"/>`).join('')}</g></svg>`
 return {id:name,owner_id:'',name,brand:'Coollects',category:'Miniaturas',notes:'',photo_path:null,created_at:'',photo:'data:image/svg+xml,'+encodeURIComponent(svg)}
}
const samples=[sample('Sunset GT','#ff843f',154),sample('Violeta RS','#b29aff',164),sample('Laguna 64','#5ee6cc',141)]
export function Showcase(){
 const [cards,setCards]=useState(samples)
 const [index,setIndex]=useState(0)
 const [paused,pause]=useState(false)
 const [open,show]=useState<Promise<boolean>|null>(null)
 const [offset,move]=useState(0)
 const start=useRef<number|null>(null)
 const moved=useRef(false)
 const touched=useRef(false)
 const active=cards[index]
 const step=(n:number)=>setIndex(i=>(i+n+cards.length)%cards.length)
 useEffect(()=>{
  const controller=new AbortController()
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)pause(true)
  fetch('/api/showcase',{signal:controller.signal}).then(r=>r.json()).then(rows=>{
   if(!touched.current&&Array.isArray(rows)&&rows.length){setIndex(0);setCards(rows)}
  }).catch(()=>{})
  return()=>controller.abort()
 },[])
 useEffect(()=>{
  if(paused||open||cards.length<2)return
  const timer=setInterval(()=>{if(!document.hidden)setIndex(i=>(i+1)%cards.length)},4800)
  return()=>clearInterval(timer)
 },[paused,open,cards.length])
 function stop(){touched.current=true;pause(true)}
 return <section className="showcase" aria-label="Vitrine de miniaturas" onKeyDown={e=>{
  if(open)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){stop();step(e.key==='ArrowLeft'?-1:1)}
 }}>
  <div className="fan" onPointerDown={e=>{
   stop();start.current=e.clientX;moved.current=false
   e.currentTarget.setPointerCapture(e.pointerId)
  }} onPointerMove={e=>{
   if(start.current===null)return
   const diff=e.clientX-start.current
   if(Math.abs(diff)>6)moved.current=true
   move(Math.max(-85,Math.min(85,diff)))
  }} onPointerCancel={()=>{move(0);start.current=null;moved.current=true}}
  onPointerUp={e=>{
   if(start.current===null)return
   const dx=e.clientX-start.current
   if(Math.abs(dx)>35)step(dx<0?1:-1)
   else if(!moved.current){
    const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/r.width
    if(cards.length>1&&(x<.23||x>.77))step(x<.23?-1:1)
    else show(startMotion())
   }
   start.current=null;move(0)
  }}>
   {(cards.length===1?[0]:[-1,0,1]).map(pos=>{
    const item=cards[(index+pos+cards.length)%cards.length]
    return <div key={cards.length>2?item.id:pos} className={pos?"fan-card":"fan-card center"} aria-hidden="true" inert style={{
     zIndex:pos?1:2,transform:'translateX(calc('+pos*91+'% + '+offset+'px)) translateY('+(pos?3:0)+'%) rotate('+(pos*12+offset*.045)+'deg) scale('+(pos ? .79 : 1)+')'
    }}><CollectibleCard item={item} href="" photoUrl={item.photo} staticCard focus="collector"/></div>
   })}
   <button className="fan-open" aria-label={'Ver '+active.name+' em HiperFoco'} onFocus={stop} onClick={e=>{if(e.detail===0)show(startMotion())}}/>
  </div>
  <div className="fan-tools">
   {cards.length>1&&<button aria-label="Anterior" onClick={()=>{stop();step(-1)}}><ChevronLeft/></button>}
   {active.author?<Link href={'/u/'+encodeURIComponent(active.author.username)}>@{active.author.username}</Link>:<small>Cartas ilustrativas</small>}
   {cards.length>1&&<>
    <button aria-label="Próxima" onClick={()=>{stop();step(1)}}><ChevronRight/></button>
    <button aria-label={paused?'Reproduzir vitrine':'Pausar vitrine'} onClick={()=>pause(!paused)}>{paused?<Play size={15}/>:<Pause size={15}/>}</button>
   </>}
  </div>
  <p>{active.notes||'Cada coleção tem uma história. Qual é a sua?'}</p>
  {open&&<HyperFocus permission={open} key={active.id} item={active} photo={active.photo} onClose={()=>show(null)}/>}
 </section>
}
