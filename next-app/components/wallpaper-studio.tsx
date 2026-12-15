'use client'

import {useEffect, useRef, useState} from 'react'
import {Download, ImageIcon, X} from 'lucide-react'
import type {ItemRow} from '@/lib/catalog'
import {itemCardPalette} from '@/lib/item-card-theme'
import {loadWallpaperPhoto, paintWallpaper, removeFlatBackdrop, type WallpaperStyle} from '@/lib/wallpaper'
import {Modal} from './modal'
import './wallpaper-studio.css'

export function WallpaperStudio({item, photo, onClose}: {item: ItemRow; photo: string; onClose: () => void}) {
 const preview = useRef<HTMLCanvasElement>(null)
 const [source, setSource] = useState<HTMLImageElement | null>(null)
 const [cutout, setCutout] = useState<HTMLCanvasElement | null>(null)
 const [useCutout, setUseCutout] = useState(false)
 const [style, setStyle] = useState<WallpaperStyle>('editorial')
 const [position, setPosition] = useState(0)
 const [showClock, setShowClock] = useState(true)
 const [busy, setBusy] = useState(false)
 const [status, setStatus] = useState('')
 const design = {name: item.name, color: itemCardPalette(item).frame, style, position, cutout: Boolean(useCutout && cutout)}
 const selected = (useCutout && cutout) || source

 useEffect(() => {
  let active = true
  loadWallpaperPhoto(photo).then(image => {
   if (!active) return
   setSource(image)
   try {
    const clipped = removeFlatBackdrop(image)
    setCutout(clipped)
    setUseCutout(Boolean(clipped))
   } catch {
    setStatus('O recorte não está disponível para esta foto.')
   }
  }).catch(() => {
   if (active) setStatus('Não foi possível carregar a foto. Feche e tente abrir novamente.')
  })
  return () => { active = false }
 }, [photo])

 useEffect(() => {
  if (selected && preview.current) paintWallpaper(preview.current, selected, design)
 }, [selected, design.name, design.color, style, position, design.cutout])

 async function download() {
  if (!selected || busy) return
  setBusy(true)
  setStatus('')
  try {
   const canvas = document.createElement('canvas')
   canvas.width = 1440
   canvas.height = 2560
   paintWallpaper(canvas, selected, design)
   const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(value => value ? resolve(value) : reject(new Error('JPEG indisponível')), 'image/jpeg', .96)
   })
   const href = URL.createObjectURL(blob)
   const link = document.createElement('a')
   link.href = href
   link.download = `coollects-${style}.jpg`
   link.click()
   setTimeout(() => URL.revokeObjectURL(href), 3000)
  } catch {
   setStatus('Não foi possível salvar. Tente novamente.')
  } finally {
   setBusy(false)
  }
 }

 return <Modal label="Criar papel de parede" onClose={onClose} className="wallpaper-dialog">
  <section className="wallpaper-studio">
   <header>
    <ImageIcon size={20} aria-hidden="true"/>
    <h2>Papel de parede</h2>
    <button type="button" aria-label="Fechar papel de parede" onClick={onClose}><X size={20}/></button>
   </header>
   <div className="wallpaper-workspace">
    <div className="wallpaper-preview">
     <canvas ref={preview} width={450} height={800} role="img" aria-label={`Prévia do papel de parede de ${item.name}`}/>
     {source && showClock && <span className="wallpaper-clock" aria-hidden="true">09:41</span>}
     {!source && !status && <span className="wallpaper-clock">Preparando foto…</span>}
    </div>
    <div className="wallpaper-settings">
     <div className="wallpaper-styles" role="group" aria-label="Estilo">
      <button type="button" aria-pressed={style === 'editorial'} onClick={() => setStyle('editorial')}>Editorial</button>
      <button type="button" aria-pressed={style === 'minimal'} onClick={() => setStyle('minimal')}>Minimalista</button>
     </div>
     <label>Altura da miniatura
      <input type="range" min={-210} max={210} value={position} onChange={event => setPosition(Number(event.target.value))}/>
     </label>
     {cutout && <label className="wallpaper-toggle"><input type="checkbox" checked={useCutout} onChange={event => setUseCutout(event.target.checked)}/> Recortar fundo</label>}
     <label className="wallpaper-toggle"><input type="checkbox" checked={showClock} onChange={event => setShowClock(event.target.checked)}/> Simular relógio</label>
     <button type="button" className="wallpaper-save" disabled={!selected || busy} onClick={() => void download()}><Download size={18}/> {busy ? 'Salvando…' : 'Salvar JPG'}</button>
     {status && <p role="status">{status}</p>}
    </div>
   </div>
  </section>
 </Modal>
}
