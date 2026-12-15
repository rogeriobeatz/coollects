'use client'

import Link from 'next/link'
import {useRouter} from 'next/navigation'
import type {ComponentProps} from 'react'

type Destination='home'|'login'|'start'
type EntryProps=Omit<ComponentProps<typeof Link>,'href'|'onNavigate'> & {href:string;destination:Destination}

function waitForEntry(destination:Destination){
 return new Promise<void>(resolve=>{
  const selector='[data-entry-page="'+destination+'"]'
  const finish=()=>{observer.disconnect();clearTimeout(timeout);resolve()}
  const observer=new MutationObserver(()=>{if(document.querySelector(selector))finish()})
  const timeout=setTimeout(finish,1200)
  if(document.querySelector(selector))finish()
  else observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-entry-page']})
 })
}

export function EntryLink({href,destination,...props}:EntryProps){
 const router=useRouter()
 return <Link {...props} href={href} onNavigate={event=>{
  const source=document.querySelector<HTMLElement>('[data-entry-page]')?.dataset.entryPage
  if(!source||source===destination||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  event.preventDefault()
  const root=document.documentElement
  if(root.dataset.entryMotion)return
  root.dataset.entryMotion=destination
  const clean=()=>{
   delete root.dataset.entryMotion
   delete root.dataset.entryPhase
  }
  const navigate=async()=>{
   const arrived=waitForEntry(destination)
   router.push(href)
   await arrived
  }
  if(typeof document.startViewTransition==='function'){
   root.dataset.entryPhase='native'
   try{
    const transition=document.startViewTransition(navigate)
    void transition.finished.then(clean,clean)
    return
   }catch{/* Older webviews use the CSS entry and exit. */}
  }
  root.dataset.entryPhase='leaving'
  setTimeout(()=>{
   root.dataset.entryPhase='arriving'
   void navigate().finally(()=>setTimeout(clean,460))
  },155)
 }}/>
}
