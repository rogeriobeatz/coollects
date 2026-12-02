'use client'
import {useCallback,useEffect,useState} from 'react'
import {Check,Package,RefreshCw} from 'lucide-react'
import {getBrowserClient} from '@/lib/supabase/client'

type InventoryForm={
 status:string
 miniature_condition:string
 packaging_condition:string
 purchase_price:string
 purchase_currency:string
 purchased_on:string
 purchase_source:string
 purchase_location:string
 purchase_reference:string
 estimated_value:string
 valuation_source:string
 valued_on:string
 storage_location:string
 private_notes:string
}
const EMPTY:InventoryForm={
 status:'owned',miniature_condition:'unknown',packaging_condition:'unknown',
 purchase_price:'',purchase_currency:'BRL',purchased_on:'',purchase_source:'',
 purchase_location:'',purchase_reference:'',estimated_value:'',valuation_source:'',
 valued_on:'',storage_location:'',private_notes:''
}
type InventoryRow=Partial<Record<keyof InventoryForm,string|number|null>>
const CONDITIONS=[['unknown','Não informado'],['sealed','Lacrado'],['loose','Sem embalagem'],['customized','Customizado'],['damaged','Danificado'],['restored','Restaurado']]
const PACKAGING=[['unknown','Não informado'],['mint','Impecável'],['near_mint','Quase impecável'],['good','Bom'],['fair','Regular'],['poor','Ruim'],['no_packaging','Sem embalagem']]
function value(row:InventoryRow,key:keyof InventoryForm){const v=row[key];return v==null?'':String(v)}
export function ItemInventoryEditor({itemId}:{itemId:string}){
 const [form,setForm]=useState<InventoryForm>(EMPTY)
 const [loading,setLoading]=useState(true)
 const [saving,setSaving]=useState(false)
 const [message,setMessage]=useState('')
 const [error,setError]=useState(false)
 const load=useCallback(async()=>{
  const db=getBrowserClient()
  if(!db){setMessage('Não foi possível conectar ao acervo.');setError(true);setLoading(false);return}
  setLoading(true);setMessage('')
  const {data,error:loadError}=await db.from('item_inventory').select('*').eq('item_id',itemId).maybeSingle()
  if(loadError){setMessage('Não foi possível carregar os dados de inventário.');setError(true)}
  else if(data){
   const row=data as InventoryRow
   setForm({
    status:value(row,'status')||'owned',
    miniature_condition:value(row,'miniature_condition')||'unknown',
    packaging_condition:value(row,'packaging_condition')||'unknown',
    purchase_price:value(row,'purchase_price'),
    purchase_currency:value(row,'purchase_currency')||'BRL',
    purchased_on:value(row,'purchased_on'),
    purchase_source:value(row,'purchase_source'),
    purchase_location:value(row,'purchase_location'),
    purchase_reference:value(row,'purchase_reference'),
    estimated_value:value(row,'estimated_value'),
    valuation_source:value(row,'valuation_source'),
    valued_on:value(row,'valued_on'),
    storage_location:value(row,'storage_location'),
    private_notes:value(row,'private_notes')
   })
  }
  setLoading(false)
 },[itemId])
 useEffect(()=>{void load()},[load])
 function change(key:keyof InventoryForm,next:string){setForm(current=>({...current,[key]:next}))}
 async function save(){
  const db=getBrowserClient();if(!db||saving)return
  setSaving(true);setMessage('')
  const payload={
   item_id:itemId,status:form.status,miniature_condition:form.miniature_condition,
   packaging_condition:form.packaging_condition,
   purchase_price:form.purchase_price===''?null:Number(form.purchase_price),
   purchase_currency:form.purchase_currency.trim().toUpperCase()||'BRL',
   purchased_on:form.purchased_on||null,purchase_source:form.purchase_source.trim()||null,
   purchase_location:form.purchase_location.trim()||null,purchase_reference:form.purchase_reference.trim()||null,
   estimated_value:form.estimated_value===''?null:Number(form.estimated_value),
   valuation_source:form.valuation_source.trim()||null,valued_on:form.valued_on||null,
   storage_location:form.storage_location.trim()||null,private_notes:form.private_notes.trim()||null
  }
  if((payload.purchase_price!==null&&(!Number.isFinite(payload.purchase_price)||payload.purchase_price<0))||
     (payload.estimated_value!==null&&(!Number.isFinite(payload.estimated_value)||payload.estimated_value<0))){
   setMessage('Informe valores válidos e não negativos.');setError(true);setSaving(false);return
  }
  const {error:saveError}=await db.from('item_inventory').upsert(payload,{onConflict:'item_id'})
  setSaving(false)
  if(saveError){setMessage('Não foi possível salvar os dados privados de inventário.');setError(true)}
  else{setMessage('Inventário atualizado.');setError(false)}
 }
 const field=(label:string,key:keyof InventoryForm,props:Record<string,string>={})=><label className="field-label">{label}<input value={form[key]} onChange={e=>change(key,e.target.value)} {...props}/></label>
 return <details className="diecast-more item-inventory-editor">
  <summary><Package size={16} aria-hidden="true"/> Inventário particular</summary>
  {loading?<p>Carregando inventário…</p>:<>
   <p className="form-help">Informações privadas do seu exemplar. Não aparecem no catálogo público.</p>
   {message&&<p role={error?'alert':'status'} className={error?'scan-notice':'form-help'}>{message}</p>}
   <div className="form-double">
    <label className="field-label">Situação<select value={form.status} onChange={e=>change('status',e.target.value)}><option value="owned">Na coleção</option><option value="for_trade">Disponível para troca</option><option value="for_sale">À venda</option></select></label>
    <label className="field-label">Condição da miniatura<select value={form.miniature_condition} onChange={e=>change('miniature_condition',e.target.value)}>{CONDITIONS.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
   </div>
   <label className="field-label">Condição da embalagem<select value={form.packaging_condition} onChange={e=>change('packaging_condition',e.target.value)}>{PACKAGING.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
   <div className="form-double">
    {field('Preço de aquisição','purchase_price',{type:'number',min:'0',step:'0.01',placeholder:'0,00'})}
    {field('Moeda','purchase_currency',{maxLength:'3',placeholder:'BRL'})}
   </div>
   <div className="form-double">
    {field('Data da compra','purchased_on',{type:'date'})}
    {field('Origem da compra','purchase_source',{maxLength:'120',placeholder:'Loja, feira, vendedor…'})}
   </div>
   {field('Local da compra','purchase_location',{maxLength:'160'})}
   {field('Referência / comprovante','purchase_reference',{maxLength:'120'})}
   <div className="form-double">
    {field('Valor estimado atual','estimated_value',{type:'number',min:'0',step:'0.01',placeholder:'0,00'})}
    {field('Data da avaliação','valued_on',{type:'date'})}
   </div>
   {field('Fonte da avaliação','valuation_source',{maxLength:'200',placeholder:'Pesquisa, anúncio, avaliação…'})}
   {field('Local de armazenamento','storage_location',{maxLength:'200',placeholder:'Estante, caixa, prateleira…'})}
   <label className="field-label">Notas privadas<textarea rows={3} maxLength={1000} value={form.private_notes} onChange={e=>change('private_notes',e.target.value)}/></label>
   <button type="button" className="save-item-button" disabled={saving} onClick={()=>void save()}>{saving?<RefreshCw size={16} className="spin"/>:<Check size={18}/>} {saving?'Salvando…':'Salvar inventário'}</button>
  </>}
 </details>
}
