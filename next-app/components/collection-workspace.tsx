'use client'
import {Modal} from './modal'
import { useCallback,useEffect,useMemo,useRef,useState } from 'react'
import {useRouter,useSearchParams} from 'next/navigation'
import { ArrowRight,Check,ChevronLeft,FolderPlus,Plus,Layers3 } from 'lucide-react'
import { AuthGate } from './auth-gate'
import { CollectionCard } from './collection-card'
import { EmptyIllustration } from './empty-illustration'
import { CollectionEmojiPicker } from './collection-emoji-picker'
import { FeedbackNotice,type NoticeKind } from './feedback-notice'
import { collectionPreviewItems,type CollectionPhoto,type PreviewLink } from '@/lib/collection-previews'
import { isCollectionEmoji } from '@/lib/collection-emoji'
import { CATEGORIES } from '@/lib/local-catalog'
import { COLLECTION_COLORS } from '@/lib/collection-colors'
import { getBrowserClient } from '@/lib/supabase/client'
import { CATALOG_CHANGED,CollectionRow,ItemRow,collectionUrlPath } from '@/lib/catalog'
import { signedImages } from '@/lib/images'
import {readAll,readChunks} from '@/lib/pagination'
import {useUnsavedChanges} from './use-unsaved-changes'
import {getSmartCollections,type SmartCollection} from '@/lib/smart-collections'
type SmartItem=Pick<ItemRow,'id'|'name'|'brand'|'category'|'details'|'photo_path'|'created_at'>
const SMART_EMOJI:Record<SmartCollection['field'],string>={manufacturer:'🚗',brand:'🏷️',scale:'📐'}
const SMART_COLORS:Record<string,string>={
 vermelho:'#E94B4B',red:'#E94B4B',laranja:'#F07832',orange:'#F07832',
 amarelo:'#E9C94A',yellow:'#E9C94A',verde:'#4D9A68',green:'#4D9A68',
 azul:'#4779C7',blue:'#4779C7',roxo:'#8757B6',purple:'#8757B6',
 rosa:'#D77FAE',pink:'#D77FAE',branco:'#B8BEC8',white:'#B8BEC8',
 preto:'#34343B',black:'#34343B',prata:'#89939F',silver:'#89939F',
 cinza:'#737B86',gray:'#737B86',grey:'#737B86'
}
function smartCollectionColor(group:SmartCollection,items:SmartItem[]){
 const first=group.itemIds.map(id=>items.find(item=>item.id===id)).find(item=>item?.details?.color)
 const raw=String(first?.details?.color||'').trim()
 if(/^#[0-9a-f]{6}$/i.test(raw))return raw
 const key=raw.toLocaleLowerCase('pt-BR')
 return SMART_COLORS[key]||(key.includes('azul')?'#4779C7':key.includes('verde')?'#4D9A68':key.includes('vermelho')?'#E94B4B':'#6125BF')
}
export function CollectionWorkspace(){return <AuthGate>{userId=><Workspace userId={userId}/>}</AuthGate>}
function Workspace({userId}:{userId:string}){
 const router=useRouter()
 const params=useSearchParams()
 const [collections,setCollections]=useState<CollectionRow[]>([])
 const [smartItems,setSmartItems]=useState<SmartItem[]>([])
 const [smartPreviews,setSmartPreviews]=useState<Record<string,CollectionPhoto[]>>({})
 const [counts,setCounts]=useState<Record<string,number>>({})
 const [previews,setPreviews]=useState<Record<string,CollectionPhoto[]>>({})
 const [loadError,setLoadError]=useState('')
 const [busy,setBusy]=useState(true)
 const [saving,setSaving]=useState(false)
 const [editing,setEditing]=useState(false)
 const [editId,setEditId]=useState<string|null>(null)
 const [step,setStep]=useState(0)
 const [category,setCategory]=useState('Miniaturas')
 const [emoji,setEmoji]=useState('')
 const [name,setName]=useState('')
 const [color,setColor]=useState('#6125BF')
 const [description,setDescription]=useState('')
 const [isPublic,setPublic]=useState(true)
 const [coverItemId,setCoverItemId]=useState<string|null>(null)
 const [coverOptions,setCoverOptions]=useState<ItemRow[]>([])
 const [filter,setFilter]=useState('Todas')
 const [message,setMessageValue]=useState('')
 const [messageKind,setMessageKind]=useState<NoticeKind>('info')
 const [deleting,setDeleting]=useState<CollectionRow|null>(null)
 const [removing,setRemoving]=useState(false)
 const [deleteError,setDeleteError]=useState('')
 const handledAction=useRef('')
 const pendingCreated=useRef<string|null>(null)
 const initialForm=useRef('')
 const formSnapshot=JSON.stringify({name,category,emoji,color,description,isPublic,coverItemId})
 useUnsavedChanges(editing&&!saving&&formSnapshot!==initialForm.current)
 function setMessage(value:string,kind:NoticeKind='error'){setMessageValue(value);setMessageKind(kind)}
 const refresh=useCallback(async()=>{
  const db=getBrowserClient();if(!db){setLoadError('Não foi possível carregar suas coleções.');setBusy(false);return}
  setLoadError('')
  try{
   const [list,ownedItems]=await Promise.all([
    readAll<CollectionRow>((from,to)=>db.from('collections').select('*',{count:'exact'}).eq('owner_id',userId).order('created_at',{ascending:false}).order('id').range(from,to)),
    readAll<SmartItem>((from,to)=>db.from('items').select('id,name,brand,category,details,photo_path,created_at',{count:'exact'}).eq('owner_id',userId).order('created_at',{ascending:false}).order('id').range(from,to))
   ])
   const joined=await readChunks<PreviewLink>(list.map(c=>c.id),ids=>readAll((from,to)=>db.from('collection_items').select('collection_id,item_id,created_at,items(id,name,photo_path)',{count:'exact'}).in('collection_id',ids).order('collection_id').order('item_id').range(from,to)))
   const picked=collectionPreviewItems(list,joined)
   const groups=getSmartCollections(ownedItems)
   const itemsById=new Map(ownedItems.map(item=>[item.id,item]))
   setCollections(list);setSmartItems(ownedItems);setCounts(picked.counts)
   const manualPaths=Object.values(picked.previews).flat().map(item=>item.photo_path).filter((path):path is string=>Boolean(path))
   const smartPaths=groups.flatMap(group=>group.itemIds.slice(0,2).flatMap(id=>{
    const photoPath=itemsById.get(id)?.photo_path
    return photoPath?[photoPath]:[]
   }))
   // Sign only the two preview images selected for each card.
   const paths=[...new Set([...manualPaths,...smartPaths])]
   const urls=await signedImages(db,paths)
   const gallery:Record<string,CollectionPhoto[]>={}
   for(const [id,items] of Object.entries(picked.previews))gallery[id]=items.flatMap(item=>{
    const src=item.photo_path?urls.get(item.photo_path):null
    return src?[{src,name:item.name}]:[]
   })
   const automaticGallery:Record<string,CollectionPhoto[]>={}
   for(const group of groups)automaticGallery[group.id]=group.itemIds.slice(0,2).flatMap(id=>{
    const item=itemsById.get(id)
    const src=item?.photo_path?urls.get(item.photo_path):null
    return item&&src?[{src,name:item.name}]:[]
   })
   setPreviews(gallery);setSmartPreviews(automaticGallery)
  }catch{setLoadError('Não foi possível carregar suas coleções. Tente novamente.')}
  finally{setBusy(false)}
 },[userId])
 useEffect(()=>{void refresh()},[refresh])
 useEffect(()=>{
  const changed=(event:Event)=>{if((event as CustomEvent<string>).detail===userId)void refresh()}
  window.addEventListener(CATALOG_CHANGED,changed)
  return()=>window.removeEventListener(CATALOG_CHANGED,changed)
 },[refresh,userId])
 useEffect(()=>{if(params.get('criar')==='1')start() // New-collection deep link from the item picker.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[])
 useEffect(()=>{
  const edit=params.get('editar')
  const remove=params.get('excluir')
  const id=edit||remove
  const action=(edit?'editar:':'excluir:')+id
  if(!id){handledAction.current='';return}
  if(busy||loadError||handledAction.current===action)return
  handledAction.current=action
  const selected=collections.find(c=>c.id===id)
  if(!selected){setMessage('Esta coleção não está disponível para gerenciar.');return}
  if(selected.is_automatic){setMessage('Coleções automáticas são organizadas pelo Coollects e não podem ser editadas como coleções manuais.');return}
  if(edit)start(selected)
  else {setDeleteError('');setDeleting(selected)}
 // Resolve contextual actions only once after the owned collections load.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[busy,loadError,collections,params])
 function reset(){pendingCreated.current=null;setEditing(false);setEditId(null);setStep(0);setCategory('Miniaturas');setEmoji('');setName('');setColor('#6125BF');setDescription('');setPublic(true);setCoverItemId(null);setCoverOptions([])}
 function start(c?:CollectionRow){
  if(c?.is_automatic){setMessage('Coleções automáticas são organizadas pelo Coollects.');return}
  if(editing&&formSnapshot!==initialForm.current&&!confirm('Descartar as alterações que ainda não foram salvas?'))return
  initialForm.current=JSON.stringify({name:c?.name||'',category:c?.category||'Miniaturas',emoji:c?.emoji||'',color:c?.color||'#6125BF',description:c?.description||'',isPublic:c?.is_public??true,coverItemId:c?.cover_item_id||null})
  setMessage('');if(c){setEditId(c.id);setCategory(c.category);setEmoji(c.emoji||'');setName(c.name);setColor(c.color);setDescription(c.description);setPublic(c.is_public);setCoverItemId(c.cover_item_id||null);
   const db=getBrowserClient();if(db)void db.from('collection_items').select('item_id').eq('collection_id',c.id).then(async({data})=>{const ids=(data||[]).map(row=>row.item_id);if(!ids.length){setCoverOptions([]);return}const result=await db.from('items').select('*').in('id',ids);setCoverOptions((result.data||[]) as ItemRow[])})}else reset();setStep(0);setEditing(true)}
 async function save(){
  if(saving)return
  const db=getBrowserClient();if(!db||!name.trim())return
  if(emoji.trim()&&!isCollectionEmoji(emoji)){setStep(2);setMessage('Escolha apenas um emoji para a coleção.');return}
  setSaving(true);setMessage('')
  try{
  const values={name:name.trim(),category,emoji:emoji.trim()||null,color,description:description.trim(),is_public:isPublic,cover_item_id:editId?coverItemId:null}
  const back=params.get('voltar')
  const itemId=!editId&&back&&/^item\/[0-9a-f-]{36}$/i.test(back)?back.slice(5):null
  const targetId=editId||pendingCreated.current
  const response=targetId
   ?await db.from('collections').update(values).eq('id',targetId).eq('owner_id',userId).select('id').single()
   :await db.from('collections').insert({...values,owner_id:userId}).select('id').single()
  if(response.error||!response.data){setSaving(false);setMessage('Não foi possível salvar a coleção. Verifique os dados e tente novamente.');return}
  if(itemId){
   pendingCreated.current=response.data.id
   const {error:linkError}=await db.from('collection_items').insert({collection_id:response.data.id,item_id:itemId})
   if(linkError&&linkError.code!=='23505'){setMessage('Coleção criada, mas não foi possível adicionar o item. Tente salvar novamente para concluir o vínculo.');void refresh();return}
  }
  setSaving(false)
  reset();setFilter('Todas');setMessage('Coleção salva e sincronizada!','success');void refresh()
  if(itemId)router.push('/item/'+encodeURIComponent(itemId))
  }catch{setMessage('Não foi possível concluir a operação. Tente novamente; seus dados continuam aqui.')}
  finally{setSaving(false)}
 }
 async function remove(c:CollectionRow){
  if(c.is_automatic||removing)return
  const db=getBrowserClient();if(!db)return
  setRemoving(true)
  setDeleteError('')
  try{
   const {data,error}=await db.from('collections').delete().eq('id',c.id).eq('owner_id',userId).select('id')
   if(error||data?.length!==1)throw new Error('Coleção não excluída')
   setMessage('Coleção excluída. Os itens foram preservados.','success')
   setDeleting(null);void refresh()
  }catch{setDeleteError('Não foi possível excluir a coleção. Tente novamente.')}
  finally{setRemoving(false)}
 }
 const displayCollections=collections.filter(c=>!c.is_automatic||(counts[c.id]||0)>=2)
 const smartGroups=useMemo(()=>getSmartCollections(smartItems),[smartItems])
 // Persisted groups use their real collection detail/social page. When the
 // schema migration is not installed yet, show the same groups as virtual
 // cards that open the matching filtered acervo instead.
 const persistedSmartKeys=new Set(displayCollections.filter(c=>c.is_automatic).map(c=>c.smart_key).filter((key):key is string=>Boolean(key)))
 const itemById=new Map(smartItems.map(item=>[item.id,item]))
 const entries=[
  ...displayCollections.map(collection=>({kind:'collection' as const,id:collection.id,sortAt:Date.parse(collection.created_at)||0,collection})),
  ...smartGroups.filter(group=>!persistedSmartKeys.has(group.id)).map(group=>({
   kind:'smart' as const,id:group.id,
   sortAt:Math.max(0,...group.itemIds.map(id=>Date.parse(itemById.get(id)?.created_at||'')||0)),
   group
  }))
 ].sort((a,b)=>b.sortAt-a.sortAt||a.id.localeCompare(b.id))
 const visible=entries.filter(entry=>filter==='Todas'||(entry.kind==='collection'?entry.collection.category:'Miniaturas')===filter)
 const manualVisible=visible.filter(entry=>entry.kind==='collection'&&!entry.collection.is_automatic)
 const automaticVisible=visible.filter(entry=>entry.kind==='smart'||(entry.kind==='collection'&&entry.collection.is_automatic))
 const filters=['Todas',...Array.from(new Set(entries.map(entry=>entry.kind==='collection'?entry.collection.category:'Miniaturas')))]
 return <section className="collection-workspace">
  <div className="collection-shelf-toolbar"><div><p className="kicker">SUA ESTANTE</p><strong>{busy?'—':entries.length} {entries.length===1?'coleção':'coleções'}</strong></div><button type="button" className="pill-btn" onClick={()=>start()} aria-label="Criar coleção"><Plus size={18}/> Nova coleção</button></div>
  {message&&<FeedbackNotice key={message} message={message} kind={messageKind}/>}
  {editing?<div className="collection-wizard">
   <div className="wizard-top"><span>{editId?'EDITAR':'CRIAR'} COLEÇÃO</span><span>0{step+1} / 04</span></div><div className="wizard-meter"><span style={{width:(step+1)*25+'%'}}/></div>
   <h2>{['O que vamos colecionar?','Dê um nome a esse universo.','Deixe com a sua cara.','Qual é a história?'][step]}</h2>
   {step===0&&<div className="wizard-categories">{CATEGORIES.map(c=><button type="button" className={'wizard-category '+(category===c.name?'picked':'')} onClick={()=>setCategory(c.name)} key={c.name}><span>{c.emoji}</span>{c.name}{category===c.name&&<Check size={14}/>}</button>)}</div>}
   {step===1&&<label className="field-label">Nome da coleção<input autoFocus maxLength={70} value={name} onChange={e=>setName(e.target.value)} placeholder="Ex.: Meus carrinhos favoritos"/></label>}
   {step===2&&<><div className="swatch-row">{COLLECTION_COLORS.map(s=><button type="button" key={s} className={'swatch '+(color===s?'current':'')} style={{backgroundColor:s}} onClick={()=>setColor(s)} aria-label={'Escolher cor '+s}>{color===s&&<Check size={18}/>}</button>)}</div><label className="field-label custom-color">Ou escolha outra cor<input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label><CollectionEmojiPicker value={emoji} category={category} onChange={setEmoji}/></>}
   {step===3&&<><label className="field-label">Descrição (opcional)<textarea rows={4} maxLength={300} value={description} onChange={e=>setDescription(e.target.value)}/></label><label className="public-switch"><input type="checkbox" checked={isPublic} onChange={e=>setPublic(e.target.checked)}/> {isPublic?'Pública':'Privada'} <small>{isPublic?'Outras pessoas podem encontrar esta coleção e ver os itens marcados como públicos.':'Esta coleção é privada. Itens privados continuam ocultos mesmo quando vinculados a coleções públicas.'}</small></label>{editId&&coverOptions.length>0&&<label className="field-label">Capa da coleção<select value={coverItemId||''} onChange={e=>setCoverItemId(e.target.value||null)}><option value="">Automática — primeiro item com foto</option>{coverOptions.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</select><small>Escolha um item da coleção para aparecer na capa.</small></label>}</>}
   <div className="wizard-preview"><span className="preview-kicker">PRÉVIA DO CARTÃO</span><CollectionCard className="collection-preview" collection={{name:name||'Minha coleção',category,color,emoji}}/></div>
   <div className="wizard-footer"><button className="text-btn" onClick={()=>step===0?((formSnapshot===initialForm.current||confirm('Descartar as alterações que ainda não foram salvas?'))&&reset()):setStep(step-1)}><ChevronLeft size={17}/>{step===0?'Cancelar':'Voltar'}</button><button disabled={saving||(step===1&&!name.trim())||(step===2&&Boolean(emoji.trim())&&!isCollectionEmoji(emoji))} className="pill-btn" onClick={()=>step===3?void save():setStep(step+1)}>{saving?'Salvando...':step===3?'Salvar coleção':'Continuar'} <ArrowRight size={18}/></button></div>
  </div>:<>
   {entries.length>1&&<div className="collection-shelf-filters"><div className="chip-rail" role="group" aria-label="Categorias de coleções">{filters.map(category=><button type="button" className={'chip '+(filter===category?'chip-active':'')} aria-pressed={filter===category} onClick={()=>setFilter(category)} key={category}>{category}</button>)}</div></div>}
   {loadError?<div className="scan-notice" role="alert">{loadError} <button type="button" onClick={()=>{setBusy(true);void refresh()}}>Tentar novamente</button></div>
    :busy?<div className="collection-shelf-loading" role="status">Preparando suas coleções…</div>
    :visible.length?<div className="collection-shelf-stack">
      {manualVisible.length>0&&<section className="collection-shelf-section" aria-labelledby="manual-collections-heading">
       <header className="collection-shelf-section-heading"><div><h2 id="manual-collections-heading">Criadas por você</h2><p>Suas escolhas, temas e recortes pessoais.</p></div><span>{manualVisible.length}</span></header>
       <div className="collection-shelf">{manualVisible.map(entry=>entry.kind==='collection'?<CollectionCard key={entry.id} showcase collection={entry.collection} href={collectionUrlPath(entry.collection.id)} photos={previews[entry.collection.id]||[]} meta={(counts[entry.collection.id]||0)+' '+(counts[entry.collection.id]===1?'item':'itens')+' · '+(entry.collection.is_public?'Pública':'Privada')}/>:null)}</div>
      </section>}
      {automaticVisible.length>0&&<section className="collection-shelf-section" aria-labelledby="automatic-collections-heading">
       <header className="collection-shelf-section-heading"><div><h2 id="automatic-collections-heading">Organizadas pelo Coollects</h2><p>Agrupamentos automáticos por montadora, fabricante e escala.</p></div><span>{automaticVisible.length}</span></header>
       <div className="collection-shelf">{automaticVisible.map(entry=>entry.kind==='collection'
        ? <CollectionCard key={entry.id} showcase automatic collection={entry.collection} href={collectionUrlPath(entry.collection.id)} photos={previews[entry.collection.id]||[]} meta={(counts[entry.collection.id]||0)+' '+(counts[entry.collection.id]===1?'item':'itens')+' · '+(entry.collection.is_public?'Pública':'Privada')}/>
        : <CollectionCard key={'smart:'+entry.id} showcase automatic collection={{name:entry.group.value,category:'Miniaturas',emoji:SMART_EMOJI[entry.group.field],color:smartCollectionColor(entry.group,smartItems)}} href={'/itens?grupo='+encodeURIComponent(entry.group.id)} photos={smartPreviews[entry.group.id]||[]} meta={entry.group.count+' '+(entry.group.count===1?'item':'itens')+' · '+entry.group.fieldLabel}/>)}</div>
      </section>}
     </div>
    :<div className="empty-collection-panel collection-shelf-empty"><EmptyIllustration kind={entries.length?'search':'shelf'}/><h2>{entries.length?'Outro universo espera por você.':'Dê um lugar às suas paixões.'}</h2><p>{entries.length?'Experimente outra categoria para encontrar suas coleções.':'Crie sua primeira coleção. Suas peças e histórias ganham uma estante só sua.'}</p>{entries.length?<button type="button" className="pill-btn" onClick={()=>setFilter('Todas')}>Ver todas</button>:<button type="button" className="pill-btn" onClick={()=>start()}><FolderPlus size={18}/> Criar coleção</button>}</div>}

  </>}
  {deleting&&<Modal label="Confirmar exclusão da coleção" onClose={()=>setDeleting(null)} busy={removing} returnFocus=".collection-shelf-toolbar button"><section className="edit-modal"><h2>Excluir coleção?</h2><p>Excluir “{deleting.name}”? Essa ação não pode ser desfeita. Os itens continuarão no seu acervo.</p>{deleteError&&<p role="alert" className="scan-notice">{deleteError}</p>}<div className="item-delete-actions"><button type="button" className="pill-btn secondary" disabled={removing} onClick={()=>setDeleting(null)}>Cancelar</button><button type="button" className="account-delete-button" disabled={removing} onClick={()=>void remove(deleting)}>{removing?"Excluindo…":"Excluir coleção"}</button></div></section></Modal>}
 </section>
}
