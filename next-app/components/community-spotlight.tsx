'use client'
import {useEffect,useState} from 'react'
import Link from 'next/link'
import {ArrowUpRight,Crown,Sparkles,Trophy} from 'lucide-react'
import {getBrowserClient} from '@/lib/supabase/client'
import {publicUrlPath} from '@/lib/catalog'
import {CollectorAvatar} from './collector-avatar'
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
 return <section className="community-spotlight" aria-labelledby="community-spotlight-title">
  <div className="community-spotlight-heading"><div><span>COOLLECTS COMMUNITY</span><h2 id="community-spotlight-title">Quem está fazendo história</h2></div><Link href="/explorar" aria-label="Ver toda a comunidade">Ver tudo <ArrowUpRight size={16}/></Link></div>
  {leader&&<Link className="community-leader-card" href={leader.username?publicUrlPath(leader.username):'/explorar'}>
   <span className="community-leader-glow" aria-hidden="true"/>
   <span className="community-leader-kicker"><Crown size={14}/> TOP COLECIONADOR · GERAL</span>
   <span className="community-leader-main"><CollectorAvatar name={leader.display_name||leader.username||'Colecionador'} seed={leader.subject_id} size="lg"/><span className="community-leader-copy"><strong>{leader.display_name||leader.username||'Colecionador'}</strong><small>{leader.score.toLocaleString('pt-BR')} miniaturas públicas</small><b>1º lugar da comunidade</b></span><ArrowUpRight size={20}/></span>
  </Link>}
  <div className="community-spotlight-secondary">
   {popular&&<Link href={popular.username?publicUrlPath(popular.username):'/explorar'} className="community-mini-highlight"><span className="community-mini-icon is-popular"><Sparkles size={17}/></span><span><small>COLECIONADOR POPULAR</small><strong>{popular.display_name||popular.username||'Colecionador'}</strong><em>{popular.score.toLocaleString('pt-BR')} seguidores</em></span></Link>}
   {collection&&<Link href={'/colecao/'+encodeURIComponent(collection.subject_id)} className="community-mini-highlight"><span className="community-mini-icon"><Trophy size={17}/></span><span><small>COLEÇÃO MAIS CURTIDA</small><strong>{collection.collection_name||'Coleção em destaque'}</strong><em>{collection.score.toLocaleString('pt-BR')} curtidas</em></span></Link>}
  </div>
 </section>
}
