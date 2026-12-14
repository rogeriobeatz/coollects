'use client'
import {useState} from 'react'
import {Search,SlidersHorizontal,ArrowUpDown,X} from 'lucide-react'
import {Modal} from './modal'
import type {CollectionRow} from '@/lib/catalog'

type ManufacturerOption=[string,string]
type Props={
 search:string;onSearchChange:(value:string)=>void
 categoryFilter:string;onCategoryChange:(value:string)=>void;categories:string[]
 manufacturerFilter:string;onManufacturerChange:(value:string)=>void;manufacturers:ManufacturerOption[]
 collectionFilter:string;onCollectionChange:(value:string)=>void;collections:CollectionRow[]
 sortBy:string;onSortChange:(value:string)=>void
 resultCount:number;totalCount:number;onClearFilters:()=>void
}
export function ItemsToolbar(props:Props){
 const [open,setOpen]=useState(false)
 const [focus,setFocus]=useState<'filters'|'sort'>('filters')
 const activeCount=Number(props.categoryFilter!=='Todas')+Number(Boolean(props.manufacturerFilter))+Number(props.collectionFilter!=='all')
 const sortLabel=props.sortBy==='name'?'Nome A–Z':props.sortBy==='old'?'Mais antigos':'Mais recentes'
 function showSheet(next:'filters'|'sort'){setFocus(next);setOpen(true)}
 return <div className="items-toolbar-start">
  <div className="items-search-controls">
   <label className="collection-search items-search"><Search size={18}/><input aria-label="Buscar no meu acervo" placeholder="Buscar item, marca ou detalhe…" value={props.search} onChange={event=>props.onSearchChange(event.target.value)}/>{props.search&&<button type="button" aria-label="Limpar busca" onClick={()=>props.onSearchChange('')}><X size={16}/></button>}</label>
   <button type="button" className="items-toolbar-button" aria-label={activeCount?'Abrir filtros, '+activeCount+' ativos':'Abrir filtros'} onClick={()=>showSheet('filters')}><SlidersHorizontal size={18}/>{activeCount>0&&<span className="items-filter-count">{activeCount}</span>}</button>
   <button type="button" className="items-toolbar-button" aria-label={'Ordenar itens: '+sortLabel} title={'Ordenar: '+sortLabel} onClick={()=>showSheet('sort')}><ArrowUpDown size={18}/></button>
  </div>
  {activeCount>0&&<div className="items-active-chips" aria-label="Filtros aplicados">
   {props.categoryFilter!=='Todas'&&<button type="button" onClick={()=>props.onCategoryChange('Todas')} aria-label={'Remover filtro '+props.categoryFilter}>{props.categoryFilter}<X size={13}/></button>}
   {props.manufacturerFilter&&<button type="button" onClick={()=>props.onManufacturerChange('')} aria-label="Remover filtro de montadora">{props.manufacturers.find(value=>value[0]===props.manufacturerFilter)?.[1]||props.manufacturerFilter}<X size={13}/></button>}
   {props.collectionFilter!=='all'&&<button type="button" onClick={()=>props.onCollectionChange('all')} aria-label="Remover filtro de coleção">{props.collectionFilter==='unassigned'?'Sem coleção':props.collections.find(collection=>collection.id===props.collectionFilter)?.name||'Coleção'}<X size={13}/></button>}
   <span role="status">{props.resultCount} de {props.totalCount}</span>
  </div>}
  {open&&<Modal label="Filtros e ordenação do acervo" onClose={()=>setOpen(false)} initialFocus={focus==='sort'?'#items-sort':'#items-category'} className="items-filter-modal">
   <section className="edit-modal items-filter-sheet">
    <button type="button" className="close-modal" onClick={()=>setOpen(false)} aria-label="Fechar filtros"><X size={22}/></button>
    <p className="items-filter-kicker">ORGANIZE SEU ACERVO</p><h2>Filtros e ordenação</h2>
    <label className="field-label">Categoria<select id="items-category" value={props.categoryFilter} onChange={event=>props.onCategoryChange(event.target.value)}>{props.categories.map(category=><option key={category} value={category}>{category}</option>)}</select></label>
    {props.manufacturers.length>0&&<label className="field-label">Montadora<select value={props.manufacturerFilter} onChange={event=>props.onManufacturerChange(event.target.value)}><option value="">Todas as montadoras</option>{props.manufacturers.map(([key,name])=><option key={key} value={key}>{name}</option>)}</select></label>}
    <label className="field-label">Coleção<select value={props.collectionFilter} onChange={event=>props.onCollectionChange(event.target.value)}><option value="all">Todas as coleções</option><option value="unassigned">Sem coleção</option>{props.collections.map(collection=><option value={collection.id} key={collection.id}>{collection.name}</option>)}</select></label>
    <label className="field-label">Ordenar por<select id="items-sort" value={props.sortBy} onChange={event=>props.onSortChange(event.target.value)}><option value="recent">Mais recentes</option><option value="old">Mais antigos</option><option value="name">Nome A–Z</option></select></label>
    <div className="items-filter-sheet-actions"><button type="button" className="text-btn" onClick={props.onClearFilters}>Limpar filtros</button><button type="button" className="pill-btn" onClick={()=>setOpen(false)}>Mostrar {props.resultCount} {props.resultCount===1?'item':'itens'}</button></div>
   </section>
  </Modal>}
 </div>
}
