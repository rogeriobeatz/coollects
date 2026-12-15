'use client'
import {useCallback,useEffect,useState} from 'react'
import {useRouter} from 'next/navigation'
import Link from 'next/link'
import {Heart,Share2,LockKeyhole,ExternalLink,Users,MoreHorizontal,Trash2} from 'lucide-react'
import {useAccount} from '@/hooks/use-account'
import {getBrowserClient} from '@/lib/supabase/client'
import {signedImage} from '@/lib/images'
import {ItemCollectionPicker} from './item-collection-picker'
import {ItemCardViewer} from './item-card-viewer'
import {ItemGallery} from './item-gallery'
import {ItemComments} from './item-comments'
import {ShareButton} from './share-button'
import {FollowButton,LikeButton,useFollowing,useItemSocial} from './social-interactions'
import {CollectorAvatar} from './collector-avatar'
import {ConnectionsSheet} from './connections-sheet'
import {BUCKET,ItemRow,CollectionRow,ProfileRow,publicUrlPath} from '@/lib/catalog'
import {Modal} from './modal'
import {itemValue} from '@/lib/item-presentation'
import {readAll,readChunks} from '@/lib/pagination'
type ItemInfo=ItemRow&{photoUrl:string|null;galleryUrls:string[]}
export function ItemShowcase({id}:{id:string}){
 const {user}=useAccount()
 const router=useRouter()
 const [item,setItem]=useState<ItemInfo|null>(null)
 const [owner,setOwner]=useState<ProfileRow|null>(null)
 const [collections,setCollections]=useState<CollectionRow[]>([])
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [visibilityError,setVisibilityError]=useState(false)
 const [picker,setPicker]=useState(false)
 const [sharing,setSharing]=useState(false)
 const [likers,setLikers]=useState(false)
 const [ownerMenuOpen,setOwnerMenuOpen]=useState(false)
 const [confirmingDelete,setConfirmingDelete]=useState(false)
 const [deleting,setDeleting]=useState(false)
 const [deleteError,setDeleteError]=useState('')
 const refresh=useCallback(async(silent=false)=>{
  const db=getBrowserClient()
  if(!db){setError('Serviço indisponível.');if(!silent)setLoading(false);return}
  if(!silent)setLoading(true)
  setError('');if(!silent)setVisibilityError(false)
  try{
   const {data,error:itemError}=await db.from('items').select('*').eq('id',id).maybeSingle()
   if(itemError||!data){
    setError('Este item é privado ou não está disponível.')
    if(!silent)setItem(null)
    return
   }
   const result=data as ItemRow
   const [profileResponse,linksResponse,url,gallery]=await Promise.all([
    db.from('profiles').select('*').eq('id',result.owner_id).maybeSingle(),
    readAll<{collection_id:string}>((from,to)=>db.from('collection_items').select('collection_id',{count:'exact'}).eq('item_id',id).order('collection_id').range(from,to)).then(data=>({data,error:null})).catch(error=>({data:[] as {collection_id:string}[],error})),
    signedImage(db,result.photo_path).catch(()=>null),
    Promise.all((result.gallery_paths||[]).map(path=>signedImage(db,path,{full:true}).catch(()=>null)))
   ])
   let visibleCollections:CollectionRow[]=[]
   let failedVisibility=Boolean(linksResponse.error)
   if(!failedVisibility){
    const ids=(linksResponse.data||[]).map(link=>link.collection_id)
    if(ids.length){
     try{visibleCollections=await readChunks<CollectionRow>(ids,chunk=>readAll((from,to)=>db.from('collections').select('*',{count:'exact'}).in('id',chunk).order('id').range(from,to)))}catch{failedVisibility=true}
    }
   }
   setVisibilityError(failedVisibility&&!result.is_public)
   setCollections(visibleCollections)
   setItem({...result,photoUrl:url,galleryUrls:gallery.filter((u):u is string=>Boolean(u))})
   setOwner((profileResponse.data||null) as ProfileRow|null)
   upgradePhoto(db,result.photo_path)
  }catch{
   setError('Não foi possível carregar este item. Verifique sua conexão e tente novamente.')
   if(!silent)setItem(null)
  }finally{if(!silent)setLoading(false)}
 },[id])
 useEffect(()=>{void refresh()},[refresh])
 const publicCollection=Boolean(item?.is_public)||collections.some(c=>c.is_public)
 const {social,status:socialStatus,retry:retryLikes}=useItemSocial(item&&publicCollection?[item.id]:[])
 const itemSocial=item?social.get(item.id):undefined
 const ownerFollowed=useFollowing(owner?.id)
 // Show the cached small copy first, then swap in the full photo once loaded.
 function upgradePhoto(db:NonNullable<ReturnType<typeof getBrowserClient>>,path:string|null){
  if(!path)return
  void signedImage(db,path,{full:true}).then(full=>{
   if(!full)return
   const img=new Image();img.onload=()=>setItem(v=>v&&v.photo_path===path?{...v,photoUrl:full}:v);img.src=full
  }).catch(()=>{/* The compressed image is still available. */})
 }
 if(loading)return <section className="item-showcase-state">Preparando a ficha técnica…</section>
 if(!item)return <section className="item-showcase-state"><LockKeyhole size={35}/><h2>Item indisponível</h2><p>{error}</p><button type="button" className="pill-btn" onClick={()=>void refresh()}>Tentar novamente</button><Link href="/explorar#busca">Explorar coleções</Link></section>
 const currentItem=item
 const isOwner=user?.id===currentItem.owner_id
 const ownerName=owner?(owner.display_name||owner.username):''
 const highlights=[
  ['Montadora',itemValue(item.details?.manufacturer)],
  ['Série',itemValue(item.details?.series)],
  ['Escala',itemValue(item.details?.scale)],
  ['Cartela',itemValue(item.details?.year)]
 ].filter(([,value])=>value).slice(0,3)
 async function deleteOwnedItem(){
  if(!isOwner||!user||deleting)return
  const db=getBrowserClient();if(!db)return
  setDeleting(true);setDeleteError('')
  try{
   const {data,error:deleteFailure}=await db.from('items').delete().eq('id',currentItem.id).eq('owner_id',user.id).select('id')
   if(deleteFailure||data?.length!==1)throw new Error('Não foi possível confirmar a exclusão.')
   const files=[currentItem.photo_path,...(currentItem.gallery_paths||[])].filter((path):path is string=>Boolean(path))
   if(files.length)await db.storage.from(BUCKET).remove(files).catch(()=>({error:true}))
   setConfirmingDelete(false)
   router.replace('/itens')
   router.refresh()
  }catch{setDeleteError('Não foi possível excluir o item. Tente novamente.')}
  finally{setDeleting(false)}
 }
 return <article className="collectible-detail">
  <div className="collectible-toolbar"><span>{item.category}</span>{isOwner&&<div className="owner-management">
   <Link href={'/itens?editar='+encodeURIComponent(item.id)}>Editar <ExternalLink size={14}/></Link>
   <div className="owner-overflow">
    <button type="button" className="owner-more-trigger" aria-label="Mais ações do item" aria-haspopup="menu" aria-expanded={ownerMenuOpen} onClick={()=>setOwnerMenuOpen(value=>!value)}><MoreHorizontal size={21}/></button>
    {ownerMenuOpen&&<div className="owner-action-menu" role="menu"><button type="button" role="menuitem" onClick={()=>{setOwnerMenuOpen(false);setDeleteError('');setConfirmingDelete(true)}}><Trash2 size={16}/>Excluir</button></div>}
   </div>
  </div>}</div>
  <ItemCardViewer item={item} photoUrl={item.photoUrl} headingLevel="h1" ownItem={isOwner} vehicleEditHref={isOwner?'/itens?editar='+encodeURIComponent(item.id):undefined}/>
  {highlights.length>0&&<dl className="item-detail-highlights">{highlights.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
  <div className="item-social">
   {publicCollection&&socialStatus==='error'&&<p className="profile-inline-error" role="alert">Não foi possível carregar as curtidas. <button type="button" onClick={retryLikes}>Tentar novamente</button></p>}
   <div className="item-social-actions">
    {publicCollection&&(itemSocial?<LikeButton size="detail" itemId={item.id} itemName={item.name} ownerId={item.owner_id} social={itemSocial}/>:socialStatus==='loading'&&<span className="like-button like-detail is-placeholder" aria-hidden="true"><Heart size={22}/></span>)}
    {publicCollection&&itemSocial&&itemSocial.likes>0&&<button type="button" className="item-social-icon" aria-label="Ver quem curtiu" title="Ver quem curtiu" onClick={()=>setLikers(true)}><Users size={19} aria-hidden="true"/></button>}
    <span className="item-social-spacer"/>
    {publicCollection?<ShareButton className="item-social-icon is-primary" path={'/item/'+encodeURIComponent(item.id)} title={item.name} text={'Olha este item'+(owner?' do acervo de '+ownerName:'')+' no Coollects: '+item.name} icon={<Share2 size={19} aria-hidden="true"/>}><span className="visually-hidden">Compartilhar</span></ShareButton>
     :isOwner&&!visibilityError&&<button type="button" className="item-social-icon is-private" aria-label="Compartilhar" title="Compartilhar" onClick={()=>{setSharing(true);setPicker(true)}}><LockKeyhole size={18} aria-hidden="true"/></button>}
   </div>
  </div>
  {owner&&!isOwner&&<div className="item-owner-row">
   <Link className="item-owner" href={publicUrlPath(owner.username)}>
    <CollectorAvatar name={ownerName} seed={owner.id} size="sm"/>
    <span><strong>{ownerName}</strong><small>@{owner.username}{collections.length>0?' · '+collections.map(c=>c.name).join(' · '):''}</small></span>
   </Link>
   <FollowButton profileId={owner.id} name={ownerName} following={ownerFollowed}/>
  </div>}
  <ItemGallery name={item.name} urls={item.galleryUrls}/>
  {visibilityError&&<p className="profile-inline-error" role="alert">Não foi possível confirmar a visibilidade deste item. <button type="button" onClick={()=>void refresh(true)}>Tentar novamente</button></p>}
  {publicCollection&&<ItemComments itemId={item.id} ownerId={item.owner_id}/>}
  {likers&&<ConnectionsSheet targetId={item.id} kinds={['likers']} initial="likers" label={'Quem curtiu '+item.name} counts={itemSocial?{likers:itemSocial.likes}:{}} onClose={()=>setLikers(false)}/>}
  {isOwner&&!visibilityError&&<div className="item-showcase-hint"><p>{publicCollection?'Este item está público e pode aparecer na comunidade.':'Este item ainda é privado. Vincule a uma coleção pública para compartilhá-lo.'}</p><button type="button" className="pill-btn" onClick={()=>{setSharing(false);setPicker(true)}}>Adicionar a uma coleção</button></div>}
  {picker&&isOwner&&<ItemCollectionPicker sharing={sharing} itemId={item.id} onClose={()=>setPicker(false)} onChanged={()=>void refresh(true)}/>}
  {isOwner&&item.category==='Miniaturas'&&item.photo_path&&<Nominate key={item.id} id={item.id} owner={item.owner_id}/>}
  {item.notes&&<details open className="collectible-more"><summary>História e observações</summary><p>{item.notes}</p></details>}
  {collections.length>0&&<details className="collectible-more"><summary>Ver coleções</summary><div className="item-showcase-collections">{collections.map(c=><Link href={'/colecao/'+encodeURIComponent(c.id)} key={c.id}>{c.name} <ExternalLink size={14}/></Link>)}</div></details>}
  {error&&<p role="alert">{error}</p>}
  {confirmingDelete&&<Modal label="Confirmar exclusão do item" onClose={()=>setConfirmingDelete(false)} busy={deleting} className="item-delete-modal" returnFocus=".owner-more-trigger"><section className="edit-modal">
   <h2>Excluir item?</h2><p>Excluir “{item.name}” do seu acervo? Essa ação não pode ser desfeita.</p>
   {deleteError&&<p role="alert" className="scan-notice">{deleteError}</p>}
   <div className="item-delete-actions"><button type="button" className="pill-btn secondary" disabled={deleting} onClick={()=>setConfirmingDelete(false)}>Cancelar</button><button type="button" className="account-delete-button" disabled={deleting} onClick={()=>void deleteOwnedItem()}>{deleting?'Excluindo…':'Excluir item'}</button></div>
  </section></Modal>}
 </article>
}

function Nominate({id,owner}:{id:string;owner:string}){
 const [featured,set]=useState<boolean|null>(null)
 const [busy,lock]=useState(false)
 const [error,fail]=useState(false)
 useEffect(()=>{
  const db=getBrowserClient()
  if(!db)return
  let live=true
  void Promise.resolve(db.from('items').select('is_public,welcome_featured').eq('owner_id',owner).eq('id',id).single())
   .then(({data})=>{if(live&&data?.is_public&&typeof data.welcome_featured==='boolean')set(data.welcome_featured)})
  return()=>{live=false}
 },[id,owner])
 if(featured===null)return null
 return <details className="collectible-more"><summary>Vitrine da comunidade</summary>
  <p>Autorize a exibição da foto, do seu perfil e de um trecho da história na entrada do Coollects.</p>
  <button className="pill-btn" disabled={busy} onClick={async()=>{
   const db=getBrowserClient()
   if(!db)return
   lock(true)
   try{
    const {data,error}=await db.from('items').update({welcome_featured:!featured}).eq('id',id).eq('owner_id',owner).select('welcome_featured').single()
    if(error)throw error
    set(data.welcome_featured);fail(false)
   }catch{fail(true)}finally{lock(false)}
  }}>{featured?'Retirar da vitrine':'Autorizar destaque'}</button>
  {error&&<p role="alert">Não foi possível atualizar. Tente novamente.</p>}
 </details>
}
