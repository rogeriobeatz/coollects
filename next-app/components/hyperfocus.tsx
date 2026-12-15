'use client'
import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent as Touch} from 'react'
import {X,Share2} from 'lucide-react'
import {Modal} from './modal'
import {ItemCardContent} from './collectible-card'
import {BrandLogo} from './brand-logo'
import {MIN_FOCUS_ZOOM,hyperfocusStory} from '@/lib/hyperfocus-export'
import {itemCardStyle} from '@/lib/item-card-theme'
import type {ItemRow} from '@/lib/catalog'
import {useJourney} from './journey'

const clamp=(n:number,max:number)=>Math.min(max,Math.max(-max,n))
type Sensor=typeof DeviceOrientationEvent & {requestPermission?:()=>Promise<string>}

// Request during the opening gesture so Safari can present its native prompt.
export async function startMotion(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return false
 try{
  const sensor=window.DeviceOrientationEvent as Sensor
  return !!sensor&&(!sensor.requestPermission||await sensor.requestPermission()==='granted')
 }catch{return false}
}

export function HyperFocus({item,photo,onClose,permission}:{permission:Promise<boolean>;item:ItemRow;photo:string|null;onClose:()=>void}){
 const card=useRef<HTMLDivElement>(null)
 const [turned,flip]=useState(false)
 const [enabled,enable]=useState(false)
 const [hint,say]=useState('Arraste para inclinar ou deslize para virar.')
 const [zoom,setZoom]=useState(MIN_FOCUS_ZOOM)
 const [fx,setFx]=useState(true)
 const [story,setStory]=useState<File|null>(null)
 const [exportError,setExportError]=useState(false)
 const room=useRef<HTMLElement>(null)
 const zoomStart=useRef(MIN_FOCUS_ZOOM)
 const pointerType=useRef('')
 const lastTap=useRef<{time:number;x:number;y:number}|null>(null)
 function toggleZoom(){
  if(photo&&!turned)setZoom(value=>value>MIN_FOCUS_ZOOM+.03?MIN_FOCUS_ZOOM:1.65)
 }
 useEffect(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)setFx(false)},[])
 useEffect(()=>{
  setStory(null);setExportError(false)
  if(!photo)return
  let active=true
  const timer=setTimeout(()=>{
   void hyperfocusStory(item,photo,zoom,fx).then(file=>{if(active)setStory(file)}).catch(()=>{if(active)setExportError(true)})
  },180)
  return()=>{active=false;clearTimeout(timer)}
 },[item,photo,zoom,fx])
 async function share(){
  if(!story)return
  try{
   if(navigator.canShare?.({files:[story]})){
    await navigator.share({files:[story],title:'HiperFoco View'})
    return
   }
  }catch(error){if(error instanceof Error&&error.name==='AbortError')return}
  const url=URL.createObjectURL(story)
  const link=document.createElement('a')
  link.href=url;link.download=story.name;link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 const {finish}=useJourney()
 const points=useRef(new Map<number,{x:number;y:number}>())
 const origin=useRef({x:0,y:0,d:0,time:0})
 const frame=useRef(0)
 function tilt(x:number,y:number){
  cancelAnimationFrame(frame.current)
  frame.current=requestAnimationFrame(()=>{
   const el=card.current
   if(!el)return
   room.current?.style.setProperty('--dust-x',x+'px')
   room.current?.style.setProperty('--dust-y',y+'px')
   // Move the photo inside the clipped window, independently of the card.
   el.style.setProperty('--photo-x',clamp(-x*.32,5.5)+'%')
   el.style.setProperty('--photo-y',clamp(-y*.32,5.5)+'%')
   el.style.setProperty('--yaw',x+'deg')
   el.style.setProperty('--pitch',-y+'deg')
   el.style.setProperty('--lx',50+x*2+'%')
   el.style.setProperty('--ly',50+y*2+'%')
  })
 }
 useEffect(()=>()=>cancelAnimationFrame(frame.current),[])
 useEffect(()=>{
  if(!enabled)return
  let zero:{x:number;y:number}|undefined
  const timeout=setTimeout(()=>{if(!zero){enable(false);say('Sem sinal de movimento. Use o toque.')}},2500)
  function move(e:DeviceOrientationEvent){
   if(e.gamma==null||e.beta==null||points.current.size||document.hidden)return
   const angle=(screen.orientation?.angle||0)*Math.PI/180
   const x=e.gamma*Math.cos(angle)+e.beta*Math.sin(angle)
   const y=e.beta*Math.cos(angle)-e.gamma*Math.sin(angle)
   zero??={x,y}
   tilt(clamp(x-zero.x,8),clamp(y-zero.y,8))
  }
  function reset(){zero=undefined;tilt(0,0)}
  window.addEventListener('deviceorientation',move)
  window.addEventListener('orientationchange',reset)
  document.addEventListener('visibilitychange',reset)
  return()=>{
   clearTimeout(timeout)
   window.removeEventListener('deviceorientation',move)
   window.removeEventListener('orientationchange',reset)
   document.removeEventListener('visibilitychange',reset)
  }
 },[enabled])
 useEffect(()=>{
  let active=true
  permission.then(granted=>{if(active)enable(granted)})
  return()=>{active=false}
 },[permission])
 function track(e:Touch){
  points.current.set(e.pointerId,{x:e.clientX,y:e.clientY})
  const [a,b]=Array.from(points.current.values())
  return b?Math.hypot(a.x-b.x,a.y-b.y):0
 }
 function down(e:Touch){
  if((e.target as Element).closest('a,button'))return
  pointerType.current=e.pointerType
  e.currentTarget.setPointerCapture(e.pointerId)
  zoomStart.current=zoom
  origin.current={x:e.clientX,y:e.clientY,d:track(e),time:performance.now()}
 }
 function drag(e:Touch){
  if(!points.current.has(e.pointerId)){
   if(e.pointerType==='mouse'&&!enabled&&!points.current.size){
    const r=e.currentTarget.getBoundingClientRect()
    tilt(((e.clientX-r.left)/r.width-.5)*24,((e.clientY-r.top)/r.height-.5)*24)
   }
   return
  }
  const d=track(e),o=origin.current
  if(o.d){
   if(d&&photo&&!turned)setZoom(Math.min(2.5,Math.max(MIN_FOCUS_ZOOM,zoomStart.current*d/o.d)))
   return
  }
  tilt(clamp((e.clientX-o.x)/4,22),clamp((e.clientY-o.y)/4,22))
 }
 function up(e:Touch){
  if(!points.current.delete(e.pointerId))return
  const o=origin.current,dx=e.clientX-o.x
  if(!o.d&&e.type==='pointerup'&&Math.abs(dx)>70&&Math.abs(dx)>Math.abs(e.clientY-o.y)*1.6&&performance.now()-o.time<550)flip(v=>!v)
  if(e.pointerType==='touch'&&e.type==='pointerup'&&!o.d&&Math.hypot(dx,e.clientY-o.y)<12&&performance.now()-o.time<280){
   const now=performance.now(),previous=lastTap.current
   if(previous&&now-previous.time<320&&Math.hypot(e.clientX-previous.x,e.clientY-previous.y)<28){
    toggleZoom()
    lastTap.current=null
   }else lastTap.current={time:now,x:e.clientX,y:e.clientY}
  }else lastTap.current=null
  if(!points.current.size)tilt(0,0)
 }
 const stage=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
  const el=stage.current
  if(!el)return
  function wheel(event:WheelEvent){
   event.preventDefault()
   if(photo&&!turned)setZoom(value=>Math.min(2.5,Math.max(MIN_FOCUS_ZOOM,value-event.deltaY*.003)))
  }
  el.addEventListener('wheel',wheel,{passive:false})
  return()=>el.removeEventListener('wheel',wheel)
 },[photo,turned])
 return <Modal label="HiperFoco" onClose={onClose} className="focus-room">
  <section ref={room} className="focus-inner" style={itemCardStyle(item)} onKeyDown={e=>{
   if(photo&&!turned&&['+','=','-','0'].includes(e.key)){
    e.preventDefault()
    setZoom(value=>e.key==='0'?MIN_FOCUS_ZOOM:Math.min(2.5,Math.max(MIN_FOCUS_ZOOM,value+(e.key==='-'?-.2:.2))))
   }
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();flip(v=>!v)}
  }}>
   <header><strong>HiperFoco View</strong><button aria-label="Fechar HiperFoco" onClick={onClose}><X size={18}/></button></header>
   {fx&&<div className="focus-atmosphere" aria-hidden="true">
    <span className="focus-halo"/>
    <span className="focus-mist focus-mist-back"/>
    <div className="focus-stars"><i/><i/></div>
   </div>}
   <div ref={stage} className="focus-stage" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}
    onPointerLeave={()=>{if(!points.current.size&&!enabled)tilt(0,0)}} onDoubleClick={()=>{if(pointerType.current==='mouse')toggleZoom()}}>
    <div ref={card} className={'focus-tilt finish-'+finish} style={{'--focus-zoom':zoom} as React.CSSProperties}>
     <div className={'focus-flip'+(turned?' turned':'')}>
      {(['collector','gearhead'] as const).map((face,i)=><article key={face} inert={turned!==Boolean(i)} aria-hidden={turned!==Boolean(i)} className={'cc-item-card cc-focus-'+face}>
       <ItemCardContent item={item} face={face} photoUrl={i?null:photo}/>
      </article>)}
     </div>
    </div>
   </div>
   {fx&&<span className="focus-mist focus-mist-front" aria-hidden="true"/>}
   <p className="focus-hint" role="status">{hint}</p>
   <footer>
    <BrandLogo/>
    <div className="focus-actions">
     <button className="focus-fx" aria-label="Efeitos visuais" aria-pressed={fx} onClick={()=>setFx(value=>!value)}>FX</button>
     {photo&&<button aria-label="Compartilhar imagem" title="Compartilhar ou salvar JPG" disabled={!story} onClick={()=>void share()}><Share2 size={19}/></button>}
    </div>
    {exportError&&<small role="status">Esta foto não pôde ser incluída no JPG.</small>}
   </footer>
  </section>
 </Modal>
}
