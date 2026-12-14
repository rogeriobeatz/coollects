'use client'
import {useEffect,useState} from 'react'
import Link from 'next/link'
import {ArrowUpRight} from 'lucide-react'
import {getBrowserClient} from '@/lib/supabase/client'
type Row={subject_id:string;subject_type:string;score:number;position:number;username:string|null;display_name:string|null;collection_name:string|null}
export function CommunitySpotlight(){
 const [leader,setLeader]=useState<Row|null>(null),[popular,setPopular]=useState<Row|null>(null),[collection,setCollection]=useState<Row|null>(null)
 const [loading,setLoading]=useState(true)
 useEffect(()=>{
  const db=getBrowserClient();if(!db){setLoading(false);return}
  let active=true
  void Promise.all([
   db.rpc('get_community_rankings',{p_category:'top_collectors',p_period_type:'all',p_limit:1}),
   db.rpc('get_community_rankings',{p_category:'most_popular',p_period_type:'all',p_limit:1}),
   db.rpc('get_community_rankings',{p_category:'top_collections',p_period_type:'all',p_limit:1})
  ]).then(([a,b,c])=>{if(!active)return;if(!a.error)setLeader(((a.data||[]) as Row[])[0]||null);if(!b.error)setPopular(((b.data||[]) as Row[])[0]||null);if(!c.error)setCollection(((c.data||[]) as Row[])[0]||null)})
   .catch(()=>{}).finally(()=>{if(active)setLoading(false)})
  return()=>{active=false}
 },[])
 if(loading||(!leader&&!popular&&!collection))return null
 return <section className="community-spotlight" aria-label="Resumo da comunidade">
  <span className="community-summary-label">COMUNIDADE</span>
  <p className="community-summary-text">
   {leader&&<><strong>{leader.display_name||leader.username||'Um colecionador'}</strong> lidera com {leader.score.toLocaleString('pt-BR')} peças</>}
   {leader&&popular&&<span aria-hidden="true"> · </span>}
   {popular&&<><strong>{popular.display_name||popular.username||'Destaque'}</strong> está entre os mais populares</>}
   {(leader||popular)&&collection&&<span aria-hidden="true"> · </span>}
   {collection&&<><strong>{collection.collection_name||'Uma coleção'}</strong> é a mais curtida</>}
  </p>
  <Link href="/explorar" className="community-summary-link">Ver comunidade <ArrowUpRight size={14}/></Link>
 </section>
}
