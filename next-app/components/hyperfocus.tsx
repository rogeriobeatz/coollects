'use client'
import {useEffect,useRef,useState,type PointerEvent as Touch} from 'react'
import {X,Rotate3D,Smartphone,ZoomIn} from 'lucide-react'
import {Modal} from './modal'
import {ItemCardContent} from './collectible-card'
import {itemCardStyle} from '@/lib/item-card-theme'
import type {ItemRow} from '@/lib/catalog'
import {useJourney} from './journey'

const clamp=(n:number,max:number)=>Math.min(max,Math.max(-max,n))
type Sensor=typeof DeviceOrientationEvent & {requestPermission?:()=>Promise<string>}

// Request during the opening gesture so Safari can present its native prompt.
export async function startMotion(automatic=true){
 if(automatic&&matchMedia('(prefers-reduced-motion: reduce)').matches)return false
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
 const [zoom,setZoom]=useState(false)
 const {finish}=useJourney()
 const points=useRef(new Map<number,{x:number;y:number}>())
 const origin=useRef({x:0,y:0,d:0,time:0})
 const frame=useRef(0)
 function tilt(x:number,y:number){
  cancelAnimationFrame(frame.current)
  frame.current=requestAnimationFrame(()=>{
   const el=card.current
   if(!el)return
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
 async function motion(){
  const granted=!enabled&&await startMotion(false)
  enable(granted)
  tilt(0,0)
  say(granted?'Movimento ativado.':enabled?'Movimento desligado.':'Sem sensor ou permissão. Use o toque.')
 }
 function track(e:Touch){
  points.current.set(e.pointerId,{x:e.clientX,y:e.clientY})
  const [a,b]=Array.from(points.current.values())
  return b?Math.hypot(a.x-b.x,a.y-b.y):0
 }
 function down(e:Touch){
  if((e.target as Element).closest('a,button'))return
  e.currentTarget.setPointerCapture(e.pointerId)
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
  if(o.d){if(d&&Math.abs(d-o.d)>20)setZoom(d>o.d);return}
  tilt(clamp((e.clientX-o.x)/4,22),clamp((e.clientY-o.y)/4,22))
 }
 function up(e:Touch){
  if(!points.current.delete(e.pointerId))return
  const o=origin.current,dx=e.clientX-o.x
  if(!o.d&&e.type==='pointerup'&&Math.abs(dx)>70&&Math.abs(dx)>Math.abs(e.clientY-o.y)*1.6&&performance.now()-o.time<550)flip(v=>!v)
  if(!points.current.size)tilt(0,0)
 }
 return <Modal label="HiperFoco" onClose={onClose} className="focus-room">
  <section className="focus-inner" onKeyDown={e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();flip(v=>!v)}
  }}>
   <header>HiperFoco<button aria-label="Fechar HiperFoco" onClick={onClose}><X size={18}/></button></header>
   <div className="focus-stage" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}
    onPointerLeave={()=>{if(!points.current.size&&!enabled)tilt(0,0)}} onDoubleClick={()=>{tilt(0,0);setZoom(false)}}>
    <div ref={card} className={'focus-tilt finish-'+finish+(zoom?' enlarged':'')} style={itemCardStyle(item)}>
     <div className={'focus-flip'+(turned?' turned':'')}>
      {(['collector','gearhead'] as const).map((face,i)=><article key={face} inert={turned!==Boolean(i)} aria-hidden={turned!==Boolean(i)} className={'cc-item-card cc-focus-'+face}>
       <ItemCardContent item={item} face={face} photoUrl={i?null:photo}/>
      </article>)}
     </div>
    </div>
   </div>
   <p className="focus-hint" role="status">{hint}</p>
   <footer>
    <button aria-label="Virar" title="Virar" onClick={()=>flip(v=>!v)}><Rotate3D size={20}/></button>
    {!turned&&photo&&<button aria-label="Zoom" title="Zoom" aria-pressed={zoom} onClick={()=>setZoom(v=>!v)}><ZoomIn size={20}/></button>}
    <button aria-label="Movimento" title="Movimento" className="motion-toggle" aria-pressed={enabled} onClick={motion}><Smartphone size={20}/></button>
   </footer>
  </section>
 </Modal>
}
