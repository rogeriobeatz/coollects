'use client'

import {useEffect, useRef, useState} from 'react'
import {Download, ImageIcon, Sparkles, X} from 'lucide-react'
import type {ItemRow} from '@/lib/catalog'
import {WALLPAPER_MODELS,isWallpaperModel,type WallpaperModel} from '@/lib/wallpaper-models'
import {Modal} from './modal'
import './wallpaper-studio.css'

export function WallpaperStudio({item, photo, onClose}: {item: ItemRow; photo: string; onClose: () => void}) {
 const [art, setArt] = useState<{url:string;file:File}|null>(null)
 const [showClock, setShowClock] = useState(true)
 const [busy, setBusy] = useState(false)
 const [model,setModel] = useState<WallpaperModel>('seedream')
 const [token,setToken] = useState<string|null>(null)
 const cacheKey = 'coollects-wallpaper:'+item.id
 useEffect(()=>{
  try {
   const saved=JSON.parse(sessionStorage.getItem(cacheKey)||'null')
   if (typeof saved?.token==='string' && isWallpaperModel(saved.model)) {
    setToken(saved.token)
    setModel(saved.model)
   }
  } catch {}
 },[cacheKey])
 function remember(value:string|null){
  setToken(value)
  try {
   if (value) sessionStorage.setItem(cacheKey,JSON.stringify({token:value,model}))
   else sessionStorage.removeItem(cacheKey)
  } catch {}
 }
 const [status, setStatus] = useState('')
 const active = useRef<AbortController|null>(null)
 useEffect(()=>()=>active.current?.abort(),[])
 useEffect(()=>()=>{if(art)URL.revokeObjectURL(art.url)},[art])

 async function run(action:'generate'|'status') {
  if (active.current) return
  const controller = new AbortController()
  active.current = controller
  setBusy(true)
  setStatus('')
  try {
   const response = await fetch('/api/wallpaper',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({itemId:item.id,action,...(action==='generate'?{model}:{token})}),
    signal:controller.signal
   })
   if (!response.ok) {
    const error = await response.json().catch(()=>null)
    if (action==='status' && response.status===404) remember(null)
    throw new Error(error?.error || 'Não foi possível gerar a arte.')
   }
   if (response.headers.get('content-type')?.includes('application/json')) {
    const result = await response.json()
    if (controller.signal.aborted) return
    if (result.status==='failed') {
     remember(null)
     setStatus('A Kie.ai não conseguiu gerar a arte. Você pode tentar outro modelo.')
    } else if (result.status==='pending') {
     if (typeof result.token==='string') {
      remember(result.token)
      setArt(null)
     }
     setStatus('A geração está na fila ou em andamento. Consulte novamente em instantes.')
    } else throw new Error('A Kie.ai retornou um status inesperado.')
    return
   }
   const blob = await response.blob()
   const extension = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[blob.type]
   if (!extension) throw new Error('A IA não retornou uma imagem utilizável.')
   if (!controller.signal.aborted) {
    setArt({url:URL.createObjectURL(blob),file:new File([blob],`coollects-wallpaper.${extension}`,{type:blob.type})})
    remember(null)
   }
  } catch (error) {
   if (!controller.signal.aborted) setStatus(error instanceof Error ? error.message : 'Não foi possível gerar a arte.')
  } finally {
   active.current = null
   if (!controller.signal.aborted) setBusy(false)
  }
 }

 async function saveImage(){
  if (!art) return
  const data = {files:[art.file]}
  try {
   if (navigator.canShare?.(data)) {
    await navigator.share(data)
    return
   }
  } catch (error) {
   if (error instanceof Error && error.name==='AbortError') return
  }
  setStatus('Abra a imagem abaixo e toque e segure nela para salvar na galeria.')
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
     {art&&<>
      <button type="button" className="wallpaper-save" onClick={()=>void saveImage()}><Download size={18}/> Salvar imagem</button>
      <a href={art.url} target="_blank" rel="noopener noreferrer">Abrir imagem original</a>
     </>}
     <label>Modelo de imagem
      <select value={model} disabled={busy||Boolean(token)} onChange={event=>{if(isWallpaperModel(event.target.value))setModel(event.target.value)}}>
       {Object.entries(WALLPAPER_MODELS).map(([id,option])=><option key={id} value={id}>{option.label} · ~{option.credits} créditos</option>)}
      </select>
     </label>
     <small>Estimativa em créditos da Kie.ai por geração com uma foto.</small>
     {token
      ? <button type="button" className="wallpaper-generate" disabled={busy} onClick={()=>void run('status')}>{busy?'Consultando…':'Consultar resposta'}</button>
      : <button type="button" className="wallpaper-generate" disabled={busy} onClick={()=>void run('generate')}><Sparkles size={18}/> {busy?'Enviando pedido…':art?'Gerar outra arte':'Gerar com IA'}</button>}
     {!token&&<small>Ao gerar, a foto cadastrada será enviada à Kie.ai e processada pelo modelo selecionado.</small>}
     {status&&<p role="status">{status}</p>}
    </div>
   </div>
  </section>
 </Modal>
}
