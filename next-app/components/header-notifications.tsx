'use client'
import { useEffect,useState } from 'react'
import { usePathname } from 'next/navigation'
import { getBrowserClient } from '@/lib/supabase/client'
import { useAccount } from '@/hooks/use-account'
import { loadActivity } from '@/lib/social-data'

import { ACTIVITY_SEEN_EVENT,hasUnread,lastSeenActivity } from '@/lib/notifications'

export function useUnreadActivity(current=false){
 const {user,loading}=useAccount()
 const path=usePathname()
 const [unread,setUnread]=useState(false)
 useEffect(()=>{
  const db=getBrowserClient()
  if(!db||!user||current){setUnread(false);return}
  let active=true
  setUnread(false)
  const refresh=()=>loadActivity(db,1).then(rows=>{if(active)setUnread(hasUnread(rows[0]?.happened_at,lastSeenActivity(user.id)))}).catch(()=>{/* Retain the previous state offline. */})
  void refresh()
  const clear=(event:Event)=>{if((event as CustomEvent<string>).detail===user.id)setUnread(false)}
  const storage=(event:StorageEvent)=>{if(event.key==='coollects-activity-seen:'+user.id)void refresh()}
  const onFocus=()=>void refresh()
  window.addEventListener(ACTIVITY_SEEN_EVENT,clear)
  window.addEventListener('storage',storage)
  window.addEventListener('focus',onFocus)
  return ()=>{active=false;window.removeEventListener(ACTIVITY_SEEN_EVENT,clear);window.removeEventListener('storage',storage);window.removeEventListener('focus',onFocus)}
 },[user?.id,current,path])
 return Boolean(user&&!loading&&!current&&unread)
}
