'use client'
import Link from 'next/link'
import {useEffect,useState} from 'react'
import {getBrowserClient} from '@/lib/supabase/client'
import {searchPattern} from '@/lib/discovery'

type Match={id:string;name:string;brand:string}
const size=8

export function PublicItemSearch({query,category}:{query:string;category:string}){
 const [rows,setRows]=useState<Match[]>([])
 const [page,setPage]=useState(0)
 const [more,setMore]=useState(false)
 const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading')
 const [attempt,retry]=useState(0)
 useEffect(()=>{
  const db=getBrowserClient()
  if(!db){setStatus('error');return}
  const controller=new AbortController()
  setStatus('loading')
  void (async()=>{
   // RLS still applies. Explicitly exclude the viewer's own private items.
   const pattern=searchPattern(query)
   let request=db.from('items')
    .select('id,name,brand,collection_items!inner(collections!inner(is_public))')
    .eq('collection_items.collections.is_public',true)
    .or(['name','brand','category','details->>manufacturer','details->>series','details->>year','details->>vehicleModel']
     .map(key=>key+'.ilike.'+pattern).join(','))
   if(category!=='Tudo')request=request.eq('category',category)
   const {data,error}=await request.order('created_at',{ascending:false}).order('id')
    .range(page*size,page*size+size).abortSignal(controller.signal)
   if(controller.signal.aborted)return
   if(error)throw error
   const matches=data||[]
   setRows(old=>[...new Map([...old,...matches.slice(0,size)].map(row=>[row.id,row])).values()])
   setMore(matches.length>size)
   setStatus('ready')
  })().catch(()=>{if(!controller.signal.aborted)setStatus('error')})
  return()=>controller.abort()
 },[query,category,page,attempt])
 return <section className="mini-results">
  <h2>Itens públicos</h2>
  {rows.map(row=><Link key={row.id} href={'/item/'+encodeURIComponent(row.id)}>{row.name}<small>{row.brand}</small></Link>)}
  {status==='loading'?<p role="status">Buscando itens…</p>
   :status==='error'?<button className="load-more" onClick={()=>retry(n=>n+1)}>Falha na busca de itens. Tentar novamente</button>
   :!rows.length?<p>Nenhum item público encontrado.</p>
   :more&&<button className="load-more" onClick={()=>setPage(n=>n+1)}>Mostrar mais itens</button>}
 </section>
}
