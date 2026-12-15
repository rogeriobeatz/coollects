'use client'

import {ranked} from '@/lib/community-milestones'
import {useEffect,useMemo,useState} from 'react'
import Link from 'next/link'
import {CarFront,ChevronRight,Clock3,Layers3,Trophy,Users} from 'lucide-react'
import {getBrowserClient} from '@/lib/supabase/client'
import {CollectorAvatar} from './collector-avatar'
import {collectionUrlPath,publicUrlPath} from '@/lib/catalog'

type Category='top_collectors'|'most_popular'|'top_collections'|'most_collected_models'
type Period='week'|'month'|'all'
type RankingRow={
 category:Category;period_type:Period;period_start:string;subject_type:'user'|'collection'|'model';subject_id:string;
 score:number;position:number;metadata:Record<string,unknown>;calculated_at:string;
 username:string|null;display_name:string|null;avatar_path:string|null;collection_name:string|null
}
const CATEGORIES:{id:Category;label:string;icon:typeof Trophy;periods:Period[]}[]=[
 {id:'top_collectors',label:'Top colecionadores',icon:Trophy,periods:['week','month','all']},
 {id:'most_popular',label:'Mais populares',icon:Users,periods:['all']},
 {id:'top_collections',label:'Coleções populares',icon:Layers3,periods:['all']},
 {id:'most_collected_models',label:'Mais colecionados',icon:CarFront,periods:['all']},
]
const PERIOD_LABEL:Record<Period,string>={week:'Esta semana',month:'Este mês',all:'Geral'}
const formatScore=(row:RankingRow)=>{
 if(row.category==='most_popular')return row.score.toLocaleString('pt-BR')+' seguidores'
 if(row.category==='top_collections')return row.score.toLocaleString('pt-BR')+' curtidas'
 if(row.category==='most_collected_models')return row.score.toLocaleString('pt-BR')+' colecionadores'
 return row.score.toLocaleString('pt-BR')+' miniaturas'
}
function podiumClass(position:number){return position===1?'ranking-first':position===2?'ranking-second':position===3?'ranking-third':''}

export function CommunityRankings(){
 const [category,setCategory]=useState<Category>('top_collectors')
 const [period,setPeriod]=useState<Period>('all')
 const [rows,setRows]=useState<RankingRow[]>([])
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [retry,setRetry]=useState(0)
 const selected=useMemo(()=>CATEGORIES.find(item=>item.id===category)!,[category])
 useEffect(()=>{
  if(!selected.periods.includes(period)){setPeriod(selected.periods[0]);return}
  let active=true
  setLoading(true);setError('')
  const db=getBrowserClient()
  if(!db){setError('Não foi possível conectar ao Coollects.');setLoading(false);return}
  void Promise.resolve(db.rpc('get_community_rankings',{p_category:category,p_period_type:period,p_limit:50}))
   .then(({data,error})=>{
    if(!active)return
    if(error)throw error
    setRows(ranked((data||[]) as RankingRow[]).sort((a,b)=>a.position-b.position))
   })
   .catch(()=>{if(active){setRows([]);setError('Não foi possível carregar este ranking. Tente novamente.') }})
   .finally(()=>{if(active)setLoading(false)})
  return()=>{active=false}
 },[category,period,retry,selected])
 const latest=!loading&&rows[0]?.calculated_at
 return <section className="community-rankings" aria-labelledby="community-rankings-title">
  <div className="community-rankings-heading">
   <div><span className="ranking-eyebrow">COOLLECTS COMMUNITY</span><h2 id="community-rankings-title">Rankings</h2><p>{category==='top_collectors'?'Miniaturas públicas no período.':category==='most_popular'?'Quem reúne mais seguidores.':category==='top_collections'?'Coleções públicas com mais curtidas.':'Modelos presentes em mais acervos.'}</p></div>
   <span className="ranking-mark" aria-hidden="true"><Trophy size={25}/></span>
  </div>
  <div className="ranking-category-rail" role="tablist" aria-label="Categorias de ranking">
   {CATEGORIES.map(item=>{const Icon=item.icon;return <button key={item.id} type="button" role="tab" aria-selected={category===item.id} className={category===item.id?'active':''} onClick={()=>{setCategory(item.id);setPeriod(item.periods[0])}}><Icon size={16}/>{item.label}</button>})}
  </div>
  <div className="ranking-period-rail" aria-label="Período do ranking">
   {selected.periods.map(value=><button key={value} type="button" aria-pressed={period===value} className={period===value?'active':''} onClick={()=>setPeriod(value)}>{PERIOD_LABEL[value]}</button>)}
  </div>
  {latest&&<p className="ranking-updated"><Clock3 size={13}/> Atualizado automaticamente · {new Date(latest).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</p>}
  {loading?<div className="ranking-loading" role="status">Calculando classificação…</div>
   :error?<div className="ranking-empty" role="alert">{error} <button type="button" onClick={()=>setRetry(value=>value+1)}>Tentar novamente</button></div>
   :rows.length===0?<div className="ranking-empty"><Trophy size={28}/><strong>Este ranking ainda está começando.</strong><span>{category==='top_collections'?'A primeira curtida em uma coleção pública abre esta disputa.':'Os destaques aparecem quando há pontuação positiva.'}</span></div>
   :<>
    {rows[0].subject_type==='user'&&<div className="ranking-podium">
     {rows.slice(0,3).map(row=><Link key={row.subject_id} href={row.username?publicUrlPath(row.username):'/explorar'} className={'ranking-podium-person '+podiumClass(row.position)}>
      <span className="ranking-podium-medal">{row.position===1?'1':row.position===2?'2':'3'}</span>
      <CollectorAvatar rank={row.position} name={row.display_name||row.username||'Colecionador'} seed={row.subject_id} size="lg"/>
      <strong>{row.display_name||row.username||'Colecionador'}</strong><small>{formatScore(row)}</small>
     </Link>)}
    </div>}
    <ol className="ranking-list" start={rows[0].subject_type==='user'?4:1}>
     {(rows[0].subject_type==='user'?rows.slice(3):rows).map(row=><li key={row.subject_id} className={row.position<=3?'ranking-top-row':''}>
      <span className={'ranking-position '+podiumClass(row.position)}>{String(row.position).padStart(2,'0')}</span>
      {row.subject_type==='user'?<Link href={row.username?publicUrlPath(row.username):'/explorar'} className="ranking-identity"><CollectorAvatar rank={row.position} name={row.display_name||row.username||'Colecionador'} seed={row.subject_id} size="md"/><span><strong>{row.display_name||row.username||'Colecionador'}</strong><small>{row.username?'@'+row.username:'Colecionador'}</small></span></Link>
       :row.subject_type==='collection'?<Link href={collectionUrlPath(row.subject_id)} className="ranking-identity ranking-text-identity"><span className="ranking-entity-icon"><Layers3 size={19}/></span><span><strong>{row.collection_name||'Coleção'}</strong><small>Coleção pública</small></span></Link>
       :<div className="ranking-identity ranking-text-identity"><span className="ranking-entity-icon"><CarFront size={19}/></span><span><strong>{String(row.metadata?.brand||'')+' '+String(row.metadata?.name||'')}</strong><small>Modelo · multimarcas</small></span></div>}
      <span className="ranking-score">{formatScore(row)}</span>
      <ChevronRight size={16} className="ranking-chevron"/>
     </li>)}
    </ol>
   </>}
  <p className="ranking-disclaimer">Classificações calculadas automaticamente a partir de atividades públicas e válidas. Atualização periódica; posições podem mudar durante a temporada.</p>
 </section>
}
