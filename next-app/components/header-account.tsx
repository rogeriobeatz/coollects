'use client'
import {useEffect,useState} from 'react'
import Link from 'next/link'
import {LogIn} from 'lucide-react'
import {usePathname} from 'next/navigation'
import {useJourney} from './journey'
import {useAccount} from '@/hooks/use-account'
import {getBrowserClient} from '@/lib/supabase/client'
import {signInHref} from '@/lib/social'
import {CollectorAvatar} from './collector-avatar'

import {useUnreadActivity} from './header-notifications'

export function HeaderAccount({notificationsCurrent=false}:{notificationsCurrent?:boolean}){
 const unread=useUnreadActivity(notificationsCurrent)
 const {data}=useJourney()
 const {user,loading}=useAccount()
 const path=usePathname()
 const [identity,setIdentity]=useState({name:'Colecionador'})
 useEffect(()=>{
  if(!user){setIdentity({name:'Colecionador'});return}
  const db=getBrowserClient();if(!db)return
  let active=true
  void Promise.resolve(db.from('profiles').select('display_name,username').eq('id',user.id).maybeSingle())
   .then(({data})=>{if(active&&data)setIdentity({name:data.display_name||data.username||'Colecionador'})})
   .catch(()=>{})
  return()=>{active=false}
 },[user?.id])
 if(loading)return <span className="header-profile-link" aria-hidden="true"/>
 if(!user)return <Link href={signInHref(path)} className="header-profile-link" aria-label="Entrar"><LogIn size={20}/></Link>
 return <Link href="/conta" className="header-profile-link header-account-link" aria-label={unread?'Minha conta, notificações não lidas':'Minha conta'}>
  {unread&&<span className="header-dot" aria-hidden="true"/>}
  {data&&<span className="journey-day" title="Dias consecutivos">{data.streak}</span>}
  <CollectorAvatar name={identity.name} seed={user.id} size="sm"/>
 </Link>
}
