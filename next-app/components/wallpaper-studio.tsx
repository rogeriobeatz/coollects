'use client'

import {useEffect, useRef, useState} from 'react'
import {Download, ImageIcon, Sparkles, X} from 'lucide-react'
import type {ItemRow} from '@/lib/catalog'
import {Modal} from './modal'
import './wallpaper-studio.css'

export function WallpaperStudio({item, photo, onClose}: {item: ItemRow; photo: string; onClose: () => void}) {
 const [art, setArt] = useState<{url:string;extension:string}|null>(null)
 const [showClock, setShowClock] = useState(true)
 const [busy, setBusy] = useState(false)
 const [status, setStatus] = useState('')
 const active = useRef<AbortController|null>(null)
 useEffect(()=>()=>active.current?.abort(),[])
 useEffect(()=>()=>{if(art)URL.revokeObjectURL(art.url)},[art])

 async function generate() {
  if (active.current) return
  const controller = new AbortController()
  active.current = controller
  setBusy(true)
  setStatus('')
  try {
   const response = await fetch('/api/wallpaper',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({itemId:item.id}),
    signal:controller.signal
   })
   if (!response.ok) {
    const error = await response.json().catch(()=>null)
    throw new Error(error?.error || 'Não foi possível gerar a arte.')
   }
   const blob = await response.blob()
   const extension = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[blob.type]
   if (!extension) throw new Error('A IA não retornou uma imagem utilizável.')
   if (!controller.signal.aborted) setArt({url:URL.createObjectURL(blob),extension})
  } catch (error) {
   if (!controller.signal.aborted) setStatus(error instanceof Error ? error.message : 'Não foi possível gerar a arte.')
  } finally {
   active.current = null
   if (!controller.signal.aborted) setBusy(false)
  }
 }

 return <Modal label="Criar papel de parede" onClose={onClose} className="wallpaper-dialog">
  <section className="wallpaper-studio">
   <header>
    <ImageIcon size={20} aria-hidden="true"/>
    <h2>Papel de parede com IA</h2>
    <button type="button" aria-label="Fechar papel de parede" onClick={onClose}><X size={20}/></button>
   </header>
   <div className="wallpaper-workspace">
    <div className="wallpaper-preview">
     <img className={art?'wallpaper-art':'wallpaper-source'} src={art?.url||photo} alt={art?`Papel de parede gerado de ${item.name}`:`Foto de referência de ${item.name}`}/>
     {art&&showClock&&<span className="wallpaper-clock" aria-hidden="true">09:41</span>}
    </div>
    <div className="wallpaper-settings">
     <p>{art?'Confira se a IA preservou os detalhes da sua miniatura.':'A IA usa a foto da sua miniatura para criar um pôster vertical e reconstruir as partes visíveis fora do blister.'}</p>
     {art&&<label className="wallpaper-toggle"><input type="checkbox" checked={showClock} onChange={event=>setShowClock(event.target.checked)}/> Simular relógio</label>}
     {art&&<a className="wallpaper-save" href={art.url} download={`coollects-wallpaper.${art.extension}`}><Download size={18}/> Salvar papel de parede</a>}
     <button type="button" className="wallpaper-generate" disabled={busy} onClick={()=>void generate()}>
      <Sparkles size={18}/> {busy?'Gerando arte…':art?'Gerar outra arte':'Gerar com IA'}
     </button>
     {!art&&<small>Ao gerar, a foto cadastrada será enviada ao Google Gemini.</small>}
     {status&&<p role="status">{status}</p>}
     {busy&&<p role="status">A IA está criando a arte. Isso pode levar alguns segundos.</p>}
    </div>
   </div>
  </section>
 </Modal>
}
