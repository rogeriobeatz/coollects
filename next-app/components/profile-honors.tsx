'use client'
import {useEffect,useState} from 'react'
import {Award,Trophy} from 'lucide-react'
import {getBrowserClient} from '@/lib/supabase/client'
import styles from './profile-honors.module.css'

type Honor={id:string;category:string;period_type:'week'|'month'|'all';period_start:string;position:number;granted_at:string}
const label=(row:Honor)=>{
 if(row.category==='top_collectors'&&row.period_type==='week')return 'Top colecionador da semana'
 if(row.category==='top_collectors'&&row.period_type==='month')return 'Top colecionador do mês'
 if(row.category==='most_active'&&row.period_type==='week')return 'Destaque de atividade semanal'
 if(row.category==='most_active'&&row.period_type==='month')return 'Destaque de atividade mensal'
 if(row.category==='most_popular')return 'Colecionador popular'
 if(row.category==='top_collections')return 'Coleção destaque'
 return 'Conquista Coollects'
}
export function ProfileHonors({profileId}:{profileId:string}){
 const [honors,setHonors]=useState<Honor[]>([])
 useEffect(()=>{
  const db=getBrowserClient();if(!db)return
  let active=true
  void Promise.resolve(db.from('community_ranking_awards').select('id,category,period_type,period_start,position,granted_at').eq('user_id',profileId).order('granted_at',{ascending:false}).limit(8))
   .then(({data,error})=>{if(active&&!error)setHonors((data||[]) as Honor[])})
   .catch(()=>{})
  return()=>{active=false}
 },[profileId])
 if(!honors.length)return null
 return <section className={styles.section} aria-label="Premiações e conquistas">
  <div className={styles.heading}><Award size={17}/><strong>Conquistas</strong><span>{honors.length}</span></div>
  <div className={styles.list}>{honors.map(honor=><span className={styles.badge} key={honor.id}><Trophy size={13}/><span>{label(honor)}</span><small>{new Date(honor.period_start+'T12:00:00').toLocaleDateString('pt-BR',{month:'short',year:'numeric'})}</small></span>)}</div>
 </section>
}
