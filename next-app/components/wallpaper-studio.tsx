'use client'

import {useCallback,useEffect,useState} from 'react'
import {Download,ImageIcon,Sparkles,X} from 'lucide-react'
import type {ItemRow} from '@/lib/catalog'
import {wallpaperStyles,wallpaperTones,type WallpaperStyle,type WallpaperTone} from '@/lib/wallpaper-models'
import {wallpaperChanged,wallpaperUpdated,type WallpaperSummary} from './wallpaper-notice'
import {Modal} from './modal'

export function WallpaperStudio({item,photo,onClose}:{item:ItemRow;photo:string;onClose:()=>void}){
 const [job,setJob]=useState<WallpaperSummary|null>(null)
 const [file,setFile]=useState<File|null>(null)
 const [style,setStyle]=useState<WallpaperStyle>('editorial')
 const [tone,setTone]=useState<WallpaperTone>('auto')
 const [busy,setBusy]=useState(true)
 const [status,setStatus]=useState('')
 const [now,setNow]=useState(Date.now)
 const load=useCallback(async(refresh=false)=>{
  const response=await fetch('/api/wallpaper?item='+encodeURIComponent(item.id)+(refresh?'&refresh=1':''),{cache:'no-store'})
  if(!response.ok)throw new Error('Não foi possível consultar o estúdio.')
  setJob((await response.json()).job??null)
 },[item.id])
 useEffect(()=>{
  const refresh=()=>void load().catch(()=>setStatus('Não foi possível consultar o estúdio.')).finally(()=>setBusy(false))
  refresh()
  window.addEventListener(wallpaperUpdated,refresh)
  return()=>window.removeEventListener(wallpaperUpdated,refresh)
 },[load])
 const pending=job?.state==='submitting'||job?.state==='pending'
 const image=job?.image
 useEffect(()=>{
  setFile(null)
  if(!image)return
  const controller=new AbortController()
  void fetch(image,{signal:controller.signal}).then(async response=>{
   if(!response.ok)throw new Error()
   const blob=await response.blob()
   if(controller.signal.aborted)return
   const ext=blob.type==='image/png'?'png':blob.type==='image/webp'?'webp':'jpg'
   setFile(new File([blob],'coollects-wallpaper.'+ext,{type:blob.type}))
  }).catch(()=>{})
  return()=>controller.abort()
 },[image])
 useEffect(()=>{
  if(!pending)return
  setNow(Date.now())
  const timer=setInterval(()=>setNow(Date.now()),1000)
  return()=>clearInterval(timer)
 },[pending])
 const seconds=job?Math.max(0,Math.floor(((job.completedAt?Date.parse(job.completedAt):now)-Date.parse(job.startedAt))/1000)):0

 async function generate(){
  setBusy(true);setStatus('')
  try{
   const response=await fetch('/api/wallpaper',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({itemId:item.id,style,tone})})
   if(!response.ok)throw new Error((await response.json().catch(()=>null))?.error||'Não foi possível iniciar.')
   await load()
  }catch(error){
   setStatus(error instanceof Error?error.message:'Não foi possível iniciar.')
   await load().catch(()=>{})
  }finally{
   window.dispatchEvent(new Event(wallpaperChanged))
   setBusy(false)
  }
 }
 async function save(){
  try{
   if(file&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return}
  }catch(error){if(error instanceof Error&&error.name==='AbortError')return}
  setStatus('Abra a imagem original e toque e segure para salvar na galeria.')
 }
 const available=!job||job.state==='failed'
 return <Modal label="Criar papel de parede" onClose={onClose} className="wallpaper-dialog">
  <section className="wallpaper-studio">
   <header><ImageIcon size={20}/><h2>Estúdio de wallpaper</h2><button type="button" onClick={onClose} aria-label="Fechar papel de parede"><X size={20}/></button></header>
   <div className="wallpaper-workspace">
    <div className="wallpaper-preview"><img src={image||photo} alt={image?'Wallpaper de '+item.name:'Foto de '+item.name}/></div>
    <div className="wallpaper-settings">
     {available&&<>
      <p><strong>Seu primeiro wallpaper é grátis.</strong> Escolha o estilo e o fundo.</p>
      <fieldset><legend>Estilo visual</legend><div className="wallpaper-styles">
       {(Object.keys(wallpaperStyles) as WallpaperStyle[]).map(id=><button type="button" key={id} aria-pressed={id===style} onClick={()=>setStyle(id)}>{wallpaperStyles[id]}</button>)}
      </div></fieldset>
      <fieldset><legend>Fundo</legend><div className="wallpaper-styles wallpaper-tones">
       {(Object.keys(wallpaperTones) as WallpaperTone[]).map(id=><button type="button" key={id} aria-pressed={id===tone} onClick={()=>setTone(id)}>{wallpaperTones[id]}</button>)}
      </div></fieldset>
      <button type="button" className="wallpaper-generate" disabled={busy} onClick={()=>void generate()}><Sparkles size={18}/> {busy?'Carregando…':'Gerar wallpaper grátis'}</button>
      <small>Ao gerar, sua foto será enviada à Kie.ai para processamento pelo Nano Banana 3.</small>
     </>}
     {pending&&<div className="wallpaper-progress">
      <strong>Seus designers interplanetários já receberam o pedido.</strong>
      <p>{seconds}s desde o envio. Pode continuar explorando. O app avisa quando a arte estiver pronta.</p>
      <button type="button" className="wallpaper-generate" disabled={busy} onClick={()=>{
       setBusy(true);void load(true).catch(()=>setStatus('A consulta falhou. Tente novamente.')).finally(()=>setBusy(false))
      }}>Consultar agora</button>
     </div>}
     {job?.state==='ready'&&<p>{job.itemId===item.id?(job.completedAt?'Wallpaper salvo no item · '+seconds+'s':'Wallpaper salvo no item.'):job.itemId?<a href={'/item/'+job.itemId+'?wallpaper=1'}>Ver sua arte grátis na outra miniatura</a>:'Sua geração grátis já foi usada.'}</p>}
     {job?.state==='unknown'&&<p>O pedido ficou sem confirmação. Entre em contato com o suporte para verificar a geração.</p>}
     {image&&<>
      <button type="button" className="wallpaper-save" onClick={()=>void save()}><Download size={18}/> Salvar imagem</button>
      <a href={image} target="_blank" rel="noopener noreferrer">Abrir imagem original</a>
     </>}
     {status&&<p role="status">{status}</p>}
    </div>
   </div>
  </section>
 </Modal>
}
