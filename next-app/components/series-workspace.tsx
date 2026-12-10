'use client'

import {useEffect,useMemo,useState} from 'react'
import Link from 'next/link'
import {useSearchParams} from 'next/navigation'
import {ArrowLeft,Layers3,Package} from 'lucide-react'
import {AuthGate} from './auth-gate'
import {BrandLogoSlot} from './brand-logo-slot'
import {getBrowserClient} from '@/lib/supabase/client'
import type {ItemRow} from '@/lib/catalog'
import {readAll} from '@/lib/pagination'
import {signedImages} from '@/lib/images'
import {buildSeriesHref,groupMiniatureSeries,seriesGroupKey,type SeriesGroup} from '@/lib/series'
import {itemValue} from '@/lib/item-presentation'

export function SeriesWorkspace(){
 return <AuthGate>{userId=><Workspace userId={userId}/>}</AuthGate>
}

function Workspace({userId}:{userId:string}){
 const params=useSearchParams()
 const brandParam=params.get('brand')
 const yearParam=params.get('year')
 const seriesParam=params.get('series')
 const hasSelection=Boolean(brandParam&&seriesParam)
 const [items,setItems]=useState<ItemRow[]>([])
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [retry,setRetry]=useState(0)
 const [photoUrls,setPhotoUrls]=useState<Record<string,string>>({})

 useEffect(()=>{
  let active=true
  async function load(){
   const db=getBrowserClient()
   if(!db){
    if(active){setError('Não foi possível conectar ao seu acervo.');setLoading(false)}
    return
   }
   setError('')
   setLoading(true)
   try{
    const rows=await readAll<ItemRow>((from,to)=>db.from('items').select('*',{count:'exact'}).eq('owner_id',userId).order('created_at',{ascending:false}).order('id').range(from,to))
    if(active)setItems(rows)
   }catch{
    if(active)setError('Não conseguimos carregar as séries do seu acervo. Tente novamente.')
   }finally{
    if(active)setLoading(false)
   }
  }
  void load()
  return()=>{active=false}
 },[userId,retry])

 const groups=useMemo(()=>groupMiniatureSeries(items),[items])
 const selectedKey=hasSelection?seriesGroupKey(brandParam,yearParam,seriesParam):''
 const selectedGroup:SeriesGroup|undefined=selectedKey?groups.find(group=>group.key===selectedKey):undefined
 const photoPaths=useMemo(
  ()=>[...new Set((selectedGroup?.items||[]).map(item=>item.photo_path).filter((path):path is string=>Boolean(path)))],
  [selectedGroup]
 )

 useEffect(()=>{
  let active=true
  const db=getBrowserClient()
  if(!selectedGroup||!db||!photoPaths.length){
   setPhotoUrls({})
   return()=>{active=false}
  }
  void signedImages(db,photoPaths).then(urls=>{
   if(!active)return
   const resolved:Record<string,string>={}
   for(const item of selectedGroup.items){
    const url=item.photo_path?urls.get(item.photo_path):null
    if(url)resolved[item.id]=url
   }
   setPhotoUrls(resolved)
  }).catch(()=>{
   if(active)setPhotoUrls({})
  })
  return()=>{active=false}
 },[selectedGroup,photoPaths])

 return <section className="series-library">
  {hasSelection
   ? <SeriesDetail group={selectedGroup} loading={loading} error={error} photoUrls={photoUrls} onRetry={()=>setRetry(value=>value+1)}/>
   : <SeriesIndex groups={groups} loading={loading} error={error} onRetry={()=>setRetry(value=>value+1)}/>}
 </section>
}

function SeriesIndex({groups,loading,error,onRetry}:{groups:SeriesGroup[];loading:boolean;error:string;onRetry:()=>void}){
 return <>
  <div className="series-index-heading">
   <p>{loading?'Carregando seu acervo…':groups.length+' séries identificadas'}</p>
   <p>Organizadas pela marca da miniatura, ano da cartela e nome da série.</p>
  </div>
  {error&&<div className="scan-notice" role="alert">{error} <button type="button" onClick={onRetry}>Tentar novamente</button></div>}
  {loading?null:groups.length===0
   ? <div className="empty-collection-panel"><div className="series-empty-symbol"><Layers3 size={34}/></div><h2>Nenhuma série identificada.</h2><p>Cadastre miniaturas com a marca e o nome da série na cartela. O ano separa edições quando estiver informado.</p><Link className="pill-btn" href="/itens">Voltar ao acervo</Link></div>
   : <div className="series-grid">{groups.map(group=><Link key={group.key} href={buildSeriesHref(group.brand,group.year,group.name)||'/series'} className="series-card">
     <div className="series-card-brand"><BrandLogoSlot value={group.brand} kind="miniaturas"/><span>{group.brand}</span></div>
     <h2>{group.name}</h2>
     <span className="series-card-year">{group.year||'Ano não informado'}</span>
     <strong>{group.totalSlots!==null?group.ownedPositions+' de '+group.totalSlots+' posições':group.items.length+' itens no acervo'}</strong>
    </Link>)}</div>}
 </>
}

function SeriesDetail({group,loading,error,photoUrls,onRetry}:{group:SeriesGroup|undefined;loading:boolean;error:string;photoUrls:Record<string,string>;onRetry:()=>void}){
 if(loading)return <p role="status">Carregando série…</p>
 return <>
  <Link href="/series" className="series-back"><ArrowLeft size={17}/> Todas as séries</Link>
  {error&&<div className="scan-notice" role="alert">{error} <button type="button" onClick={onRetry}>Tentar novamente</button></div>}
  {!group
   ? <div role="status" className="empty-collection-panel"><h2>Esta série não está no seu acervo.</h2><p>Ela pode ter sido removida ou os dados da cartela foram alterados.</p><Link href="/series" className="pill-btn">Ver séries</Link></div>
   : <>
    <header className="series-detail-heading">
     <div className="series-card-brand"><BrandLogoSlot value={group.brand} kind="miniaturas"/><span>{group.brand}</span></div>
     <p>{group.year||'Ano da cartela não informado'}</p>
     <h2>{group.name}</h2>
     <span>{group.items.length} {group.items.length===1?'item':'itens'} cadastrados</span>
    </header>
    {group.totalSlots!==null
     ? <>
       <div className="series-progress-copy"><strong>{group.ownedPositions} de {group.totalSlots} posições encontradas</strong><span>Os espaços vazios mostram somente números que ainda não aparecem no seu acervo.</span></div>
       <div className="series-slot-grid">{group.slots.map(slot=><article key={slot.position} className={'series-slot'+(slot.items.length?' is-filled':' is-empty')} aria-label={'Posição '+slot.position+' de '+group.totalSlots+(slot.items.length?', preenchida':', faltando no acervo')}>
        <strong className="series-slot-number">{slot.position}</strong>
        {slot.items.length
         ? <div className="series-slot-items">{slot.items.map(item=><Link key={item.id} href={'/item/'+encodeURIComponent(item.id)} className="series-slot-item" title={item.name}>
            <span className="series-slot-photo">{photoUrls[item.id]?<img src={photoUrls[item.id]} alt=""/>:<Package size={21} aria-hidden="true"/>}</span>
            <span>{item.name}</span>
           </Link>)}</div>
         : <p className="series-slot-empty">Falta no acervo</p>}
       </article>)}</div>
       {group.unnumbered.length>0&&<UnnumberedItems items={group.unnumbered}/>}
      </>
     : <>
       <p className="series-numbering-note">{group.inconsistentDenominators?'A numeração desta série tem denominadores diferentes. Os espaços vazios não serão estimados.':'Não há numeração válida no formato x/y para calcular posições.'}</p>
       <UnnumberedItems items={group.unnumbered}/>
      </>}
   </>}
 </>
}

function UnnumberedItems({items}:{items:ItemRow[]}){
 return <section className="series-unnumbered">
  <h3>Itens sem posição confiável</h3>
  <div>{items.map(item=><Link key={item.id} href={'/item/'+encodeURIComponent(item.id)}><span>{item.name}</span><small>{itemValue(item.details?.seriesNumber)||'Sem numeração'}</small></Link>)}</div>
 </section>
}
