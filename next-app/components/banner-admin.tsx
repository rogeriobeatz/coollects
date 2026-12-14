'use client'
import {useCallback,useEffect,useState} from 'react'
import Link from 'next/link'
import {ArrowDown,ArrowLeft,ArrowUp,ExternalLink,ImagePlus,Power,Trash2,Upload} from 'lucide-react'
import {getBrowserClient} from '@/lib/supabase/client'
import {AuthGate} from '@/components/auth-gate'
type Banner={id:string;image_path:string;target_url:string;sort_order:number;is_active:boolean;created_at:string}
export function BannerAdmin({userId}:{userId:string}){
 const [rows,setRows]=useState<Banner[]>([])
 const [url,setUrl]=useState('')
 const [file,setFile]=useState<File|null>(null)
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const [loading,setLoading]=useState(true)
 const [authorized,setAuthorized]=useState<boolean|null>(null)
 const db=getBrowserClient()
 const load=useCallback(async()=>{
  if(!db)return
  setLoading(true)
  const {data,error}=await db.from('coollects_banners').select('*').order('sort_order',{ascending:true}).order('created_at',{ascending:false})
  if(error)setMessage('Não foi possível carregar os banners.')
  else setRows((data||[]) as Banner[])
  setLoading(false)
 },[db])
 useEffect(()=>{let alive=true;async function verify(){if(!db){if(alive){setAuthorized(false);setLoading(false)}return}const result=await db.rpc('is_coollects_admin');if(!alive)return;const allowed=!result.error&&result.data===true;setAuthorized(allowed);if(allowed)await load();else setLoading(false)}void verify();return()=>{alive=false}},[db,load])
 if(authorized===null)return <div className="banner-admin"><p>Verificando permissões…</p></div>
 if(!authorized)return <section className="banner-admin"><h1>Acesso restrito</h1><p>Esta área é exclusiva da administração do Coollects.</p><Link href="/admin">Voltar ao painel</Link></section>
 async function add(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();if(!db||!file||busy)return
  if(file.type!=='image/jpeg'){setMessage('Envie uma imagem JPG.');return}
  if(file.size>5*1024*1024){setMessage('O JPG deve ter no máximo 5 MB.');return}
  let parsed:URL
  try{parsed=new URL(url)}catch{setMessage('Informe um link válido.');return}
  if(!['http:','https:'].includes(parsed.protocol)){setMessage('O link precisa começar com http ou https.');return}
  setBusy(true);setMessage('')
  const id=crypto.randomUUID(),path=id+'.jpg'
  const upload=await db.storage.from('coollects-banners').upload(path,file,{contentType:'image/jpeg',upsert:false,cacheControl:'3600'})
  if(upload.error){setMessage('Falha no upload: '+upload.error.message);setBusy(false);return}
  const insert=await db.from('coollects_banners').insert({id,image_path:path,target_url:parsed.toString(),sort_order:rows.length,is_active:true})
  if(insert.error){await db.storage.from('coollects-banners').remove([path]);setMessage('Falha ao salvar o banner: '+insert.error.message);setBusy(false);return}
  setFile(null);setUrl('');const input=document.getElementById('banner-jpg') as HTMLInputElement|null;if(input)input.value=''
  setMessage('Banner adicionado.');await load();setBusy(false)
 }
 async function toggle(row:Banner){
  if(!db)return
  const {error}=await db.from('coollects_banners').update({is_active:!row.is_active}).eq('id',row.id)
  if(error)setMessage('Não foi possível alterar o status.');else await load()
 }
 async function move(row:Banner,delta:number){
  if(!db)return
  const index=rows.findIndex(item=>item.id===row.id),other=rows[index+delta]
  if(!other)return
  const updates=await Promise.all([
   db.from('coollects_banners').update({sort_order:other.sort_order}).eq('id',row.id),
   db.from('coollects_banners').update({sort_order:row.sort_order}).eq('id',other.id)
  ])
  if(updates.some(result=>result.error))setMessage('Não foi possível reordenar os banners.');else await load()
 }
 async function remove(row:Banner){
  if(!db||!window.confirm('Excluir este banner permanentemente?'))return
  const {error}=await db.from('coollects_banners').delete().eq('id',row.id)
  if(error){setMessage('Não foi possível excluir o banner.');return}
  await db.storage.from('coollects-banners').remove([row.image_path]);await load();setMessage('Banner excluído.')
 }
 if(loading)return <div className="banner-admin"><p>Carregando banners…</p></div>
 return <main className="banner-admin">
  <header className="banner-admin-head"><Link href="/admin" aria-label="Voltar ao painel"><ArrowLeft size={18}/></Link><div><span>COOLLECTS / ADMIN</span><h1>Publicidade</h1><p>Adicione JPGs e escolha para onde cada banner leva.</p></div></header>
  <form className="banner-admin-form" onSubmit={add}>
   <label htmlFor="banner-jpg">Imagem JPG</label><input id="banner-jpg" type="file" accept="image/jpeg,.jpg,.jpeg" required onChange={event=>setFile(event.target.files?.[0]||null)}/>
   <label htmlFor="banner-url">Link de destino</label><input id="banner-url" type="url" inputMode="url" placeholder="https://loja.com.br/produto" value={url} onChange={event=>setUrl(event.target.value)} required/>
   <button type="submit" disabled={busy||!file||!url}><Upload size={17}/>{busy?'Enviando…':'Adicionar banner'}</button>
   <small>JPG até 5 MB. Os banners ativos aparecem na Home.</small>
  </form>
  {message&&<p className="banner-admin-message" role="status">{message}</p>}
  <section className="banner-admin-list"><h2>Banners cadastrados <span>{rows.length}</span></h2>
   {!rows.length?<p className="banner-admin-empty"><ImagePlus size={25}/>Nenhum banner cadastrado ainda.</p>:rows.map((row,index)=>{
    const image=db?.storage.from('coollects-banners').getPublicUrl(row.image_path).data.publicUrl
    return <article className="banner-admin-row" key={row.id}>
     {image&&<img src={image} alt="Prévia do banner"/>}
     <div className="banner-admin-row-info"><strong>{row.is_active?'Ativo':'Pausado'}</strong><a href={row.target_url} target="_blank" rel="noopener noreferrer">{row.target_url}<ExternalLink size={13}/></a></div>
     <div className="banner-admin-actions">
      <button type="button" title="Mover para cima" aria-label="Mover para cima" disabled={index===0} onClick={()=>void move(row,-1)}><ArrowUp size={16}/></button>
      <button type="button" title="Mover para baixo" aria-label="Mover para baixo" disabled={index===rows.length-1} onClick={()=>void move(row,1)}><ArrowDown size={16}/></button>
      <button type="button" title={row.is_active?'Pausar':'Ativar'} aria-label={row.is_active?'Pausar':'Ativar'} onClick={()=>void toggle(row)}><Power size={16}/></button>
      <button type="button" title="Excluir" aria-label="Excluir" onClick={()=>void remove(row)}><Trash2 size={16}/></button>
     </div>
    </article>
   })}
  </section>
 </main>
}

export function BannerAdminPage(){return <AuthGate>{userId=><BannerAdmin userId={userId}/>}</AuthGate>}
