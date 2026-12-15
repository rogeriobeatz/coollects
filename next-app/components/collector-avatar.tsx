'use client'
import {useEffect,useState} from 'react'
import {avatarTone,initials} from '@/lib/social'
import {getBrowserClient} from '@/lib/supabase/client'
import {loadCommunityLeaders} from '@/lib/community-recognition'

type Size='xs'|'sm'|'md'|'lg'
const AVATAR_BUCKET='coollects-avatars'
const cache=new Map<string,string|null>()
const pending=new Map<string,Promise<string|null>>()
export const AVATAR_UPDATED='coollects:avatar-updated'

async function lookup(seed:string):Promise<string|null>{
 if(cache.has(seed))return cache.get(seed)??null
 if(pending.has(seed))return pending.get(seed)!
 const task=(async()=>{
  const db=getBrowserClient()
  if(!db)return null
  const {data,error}=await db.from('profiles').select('avatar_path').eq('id',seed).maybeSingle()
  if(error||!data)return null
  const path=typeof data.avatar_path==='string'?data.avatar_path:''
  const url=path.startsWith(seed+'/')&&/^[-a-f0-9/]+\.(webp|jpg|png)$/i.test(path)?db.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl:null
  cache.set(seed,url)
  return url
 })().finally(()=>pending.delete(seed))
 pending.set(seed,task)
 return task
}
export function notifyAvatarUpdated(userId:string){
 cache.delete(userId)
 if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(AVATAR_UPDATED,{detail:userId}))
}
/** Shared across feed, profiles, comments and rail. Falls back to branded initials. */
export function CollectorAvatar({name,seed,size='md',rank}:{rank?:number;name:string;seed:string;size?:Size}){
 const [url,setUrl]=useState<string|null>(()=>cache.get(seed)??null)
 const [leader,setLeader]=useState<{id:string;position:number}>()
 const position=rank??(leader?.id===seed?leader.position:0)
 const champion=position>0&&position<=3
 useEffect(()=>{
  let active=true
  void lookup(seed).then(next=>{if(active)setUrl(next)}).catch(()=>{})
  if(rank===undefined)void loadCommunityLeaders().then(ids=>{if(active)setLeader({id:seed,position:ids.get(seed)??0})}).catch(()=>{})
  const changed=(event:Event)=>{
   if((event as CustomEvent<string>).detail!==seed)return
   void lookup(seed).then(next=>{if(active)setUrl(next)}).catch(()=>{})
  }
  window.addEventListener(AVATAR_UPDATED,changed)
  return ()=>{active=false;window.removeEventListener(AVATAR_UPDATED,changed)}
 },[seed,rank])
 return <span className={'collector-avatar avatar-'+size+' avatar-'+avatarTone(seed)+(champion?' is-community-champion place-'+position:'')} aria-label={champion?name+', '+position+'º lugar':undefined} title={champion?position+'º lugar':undefined}>
  {url?<img src={url} alt="" loading="lazy" decoding="async" onError={()=>setUrl(null)}/>:initials(name)}
 </span>
}
