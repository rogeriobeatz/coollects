'use client'

import Link from 'next/link'
import {useEffect,useState} from 'react'
import {useAccount} from '@/hooks/use-account'

export type WallpaperSummary = {
 id:string;itemId:string|null;state:string;startedAt:string;completedAt?:string|null;image?:string
}
export const wallpaperChanged='coollects:wallpaper-changed'
export const wallpaperUpdated='coollects:wallpaper-updated'

export function WallpaperNotice() {
 const {user}=useAccount()
 const [ready,setReady]=useState<WallpaperSummary|null>(null)
 useEffect(()=>{
  setReady(null)
  if(!user?.id)return
  const controller=new AbortController()
  let timer:ReturnType<typeof setTimeout>|undefined
  let busy=false
  let recheck=false
  let state=''
  async function check(refresh=false){
   if(controller.signal.aborted||document.hidden)return
   if(busy){recheck=true;return}
   clearTimeout(timer)
   busy=true
   try {
    const response=await fetch('/api/wallpaper'+(refresh?'?refresh=1':''),{signal:controller.signal,cache:'no-store'})
    if(!response.ok)throw new Error()
    const job:WallpaperSummary|null=(await response.json()).job
    if(controller.signal.aborted)return
    if(job?.state!==state)window.dispatchEvent(new Event(wallpaperUpdated))
    state=job?.state||''
    if(job?.state==='ready'&&job.itemId&&sessionStorage.getItem('wallpaper-seen:'+user?.id)!==job.id)setReady(job)
   }catch{/* A temporary error should leave the pending job in the database. */}
   finally{
    busy=false
    if(recheck){recheck=false;timer=setTimeout(()=>void check(true),0)}
    else if(!controller.signal.aborted&&['pending','submitting'].includes(state))timer=setTimeout(()=>void check(true),18_000)
   }
  }
  const wake=()=>void check(true)
  void check(true)
  document.addEventListener('visibilitychange',wake)
  window.addEventListener(wallpaperChanged,wake)
  return()=>{
   controller.abort();clearTimeout(timer)
   document.removeEventListener('visibilitychange',wake)
   window.removeEventListener(wallpaperChanged,wake)
  }
 },[user?.id])
 if(!ready?.itemId||!user)return null
 function dismiss(){
  if(ready)sessionStorage.setItem('wallpaper-seen:'+user?.id,ready.id)
  setReady(null)
 }
 return <aside className="wallpaper-notice" role="status">
  <strong>Seu wallpaper ficou pronto!</strong>
  <Link href={'/item/'+ready.itemId+'?wallpaper=1'} onClick={dismiss}>Ver wallpaper</Link>
  <button type="button" aria-label="Dispensar aviso do wallpaper" onClick={dismiss}>×</button>
 </aside>
}
