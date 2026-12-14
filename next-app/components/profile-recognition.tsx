'use client'
import {useEffect,useState} from 'react'
import {Crown,Medal,Sparkles,Trophy} from 'lucide-react'
import {getBrowserClient} from '@/lib/supabase/client'
type Row={subject_id:string;position:number;score:number}
export function ProfileRecognition({profileId}:{profileId:string}){
 const [rows,setRows]=useState<{key:string;label:string;position:number}[]>([])
 useEffect(()=>{
  const db=getBrowserClient();if(!db)return
  let active=true
  void Promise.all([
   db.rpc('get_community_rankings',{p_category:'top_collectors',p_period_type:'all',p_limit:100}),
   db.rpc('get_community_rankings',{p_category:'top_collectors',p_period_type:'month',p_limit:100}),
   db.rpc('get_community_rankings',{p_category:'top_collectors',p_period_type:'week',p_limit:100}),
   db.rpc('get_community_rankings',{p_category:'most_popular',p_period_type:'all',p_limit:100})
  ]).then(results=>{
   if(!active)return
   const labels=['Top colecionador geral','Top colecionador do mês','Top colecionador da semana','Colecionador popular']
   const found=results.flatMap((result,index)=>result.error?[]:((result.data||[]) as Row[]).filter(row=>row.score>0&&row.subject_id===profileId).map(row=>({key:String(index),label:labels[index],position:row.position})))
   setRows(found)
  }).catch(()=>{})
  return()=>{active=false}
 },[profileId])
 if(!rows.length)return null
 return <section className="profile-recognition" aria-label="Destaques atuais na comunidade">
  <div className="profile-recognition-heading"><Trophy size={16}/><strong>Em destaque na comunidade</strong></div>
  <div className="profile-recognition-list">{rows.map(row=><span key={row.key} className={'profile-recognition-badge '+(row.key==='0'?'is-all-time':'')}><span>{row.key==='0'?<Crown size={14}/>:row.key==='1'?<Medal size={14}/>:<Sparkles size={14}/>}</span>{row.label}{row.position>1&&<small>#{row.position}</small>}</span>)}</div>
 </section>
}
