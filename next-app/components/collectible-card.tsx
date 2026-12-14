'use client'

import {useEffect,useState,type ReactNode} from 'react'
import {getBrowserClient} from '@/lib/supabase/client'
import {freshItemPhoto} from '@/lib/images'
import Link from 'next/link'
import {ImageIcon,Gauge,Layers3,ArrowUpRight,Search,PencilLine} from 'lucide-react'
import {BrandLogoSlot} from './brand-logo-slot'
import {useItemPresentation} from './item-presentation-provider'
import type {ItemRow} from '@/lib/catalog'
import {itemCardStyle} from '@/lib/item-card-theme'
import {conditionLabel,itemValue,miniatureSpecs,vehicleSpecs,type ItemFocus} from '@/lib/item-presentation'

type Props={item:ItemRow;photoUrl:string|null;href:string;seriesHref?:string;actions?:ReactNode;footer?:ReactNode;focus?:ItemFocus;staticCard?:boolean;showMiniatureBadge?:boolean;vehicleEditHref?:string}

/** One item identity is shared across the library, collections, deck and detail. */
export function CollectibleCard({item,photoUrl,href,seriesHref,actions,footer,focus,staticCard=false,showMiniatureBadge=true,vehicleEditHref}:Props){
 const preference=useItemPresentation()
 const face=focus??preference.focus
 return <article className={'cc-item-card cc-focus-'+face} style={itemCardStyle(item)} data-item-id={item.id}>
  <ItemCardContent item={item} photoUrl={photoUrl} face={face} href={staticCard?undefined:href} seriesHref={staticCard?undefined:seriesHref} actions={staticCard?undefined:actions} showMiniatureBadge={showMiniatureBadge} vehicleEditHref={vehicleEditHref}/>
  {footer}
 </article>
}

export function ItemCardContent({item,photoUrl,face,href,seriesHref,actions,headingLevel='h3',showMiniatureBadge=true,vehicleEditHref}:{ 
 item:ItemRow;photoUrl:string|null;face:ItemFocus;href?:string;seriesHref?:string;actions?:ReactNode;headingLevel?:'h1'|'h3';showMiniatureBadge?:boolean;vehicleEditHref?:string
}){
 const [failedPhoto,setFailedPhoto]=useState<string|null>(null)
 const [retryUrl,setRetryUrl]=useState<string|null>(null)
 useEffect(()=>{setFailedPhoto(null);setRetryUrl(null)},[photoUrl,item.photo_path])
 async function retryPhoto(){
  if(!item.photo_path)return
  const db=getBrowserClient();if(!db)return
  const fresh=await freshItemPhoto(db,item.photo_path)
  if(fresh){setFailedPhoto(null);setRetryUrl(fresh)}else setFailedPhoto(photoUrl)
 }
 const activePhoto=retryUrl||photoUrl
 const brand=itemValue(item.brand),manufacturer=itemValue(item.details?.manufacturer)
 const mini=item.category==='Miniaturas'
 const scale=itemValue(item.details?.scale)
 const Heading=headingLevel
 const name=face==='gearhead'&&mini?(itemValue(item.details?.vehicleModel)||item.name):item.name
 const title=href?<Link className="cc-item-title" href={href} title={name}>{name}</Link>:<Heading className="cc-item-title">{name}</Heading>
 if(face==='gearhead'){
  const specs=mini?vehicleSpecs(item):miniatureSpecs(item)
  const searchTerms=[manufacturer,itemValue(item.details?.vehicleModel)||item.name,itemValue(item.details?.vehicleYear),'ficha técnica'].filter(Boolean).join(' ')
  const searchHref='https://www.google.com/search?q='+encodeURIComponent(searchTerms)
  return <div className="cc-technical-face">
   <div className="cc-technical-top"><span>{mini?'GEARHEAD / VEÍCULO':'FICHA / COLECIONÁVEL'}</span><Gauge size={16} aria-hidden="true"/>{actions&&<div className="cc-item-actions">{actions}</div>}</div>
   <div className="cc-technical-identity">
    {mini&&manufacturer?<><BrandLogoSlot value={manufacturer} kind="montadoras"/><p className="cc-manufacturer">{manufacturer}</p></>:<Layers3 size={29} aria-hidden="true"/>}
    {title}
    {!mini&&brand&&<p className="cc-manufacturer">{brand}</p>}
    {mini&&itemValue(item.details?.vehicleYear)&&<span className="cc-vehicle-year">{itemValue(item.details?.vehicleYear)}</span>}
   </div>
   {specs.length?<dl className="cc-technical-specs">{specs.map(spec=><div key={spec.key}><dt>{spec.label}</dt><dd>{spec.value}</dd></div>)}</dl>:<div className="cc-technical-empty-state">
    <div className="cc-technical-skeleton" aria-hidden="true"><span/><span/><span/><span/></div>
    <p className="cc-technical-empty">{mini?'Os dados técnicos deste veículo ainda precisam ser preenchidos.':'Mais detalhes ficam disponíveis na ficha do item.'}</p>
    {vehicleEditHref&&<Link className="cc-technical-cta" href={vehicleEditHref}><PencilLine size={15}/>Preencher ficha técnica</Link>}
    {mini&&<a className="cc-technical-search" href={searchHref} target="_blank" rel="noopener noreferrer"><Search size={15}/>Buscar ficha técnica</a>}
   </div>}
   {mini&&itemValue(item.details?.vehicleSource)&&<p className="cc-spec-source">Fonte: {itemValue(item.details?.vehicleSource)}</p>}
   <div className="cc-card-signature"><span>{mini?'FICHA DO VEÍCULO':item.category}</span><strong>coollects</strong></div>
  </div>
 }
 const photo=<>{activePhoto&&failedPhoto!==activePhoto?<img src={activePhoto} alt={item.name} loading="lazy" onError={()=>{if(retryUrl)setFailedPhoto(activePhoto);else void retryPhoto()}}/>:<span className="cc-item-no-photo"><ImageIcon size={32} aria-hidden="true"/><small>Sem foto</small></span>}
  {brand&&<span className="cc-photo-brand"><BrandLogoSlot value={brand} kind="miniaturas"/></span>}
  {(showMiniatureBadge||scale||item.category!=='Miniaturas')&&<span className="cc-photo-category"><Layers3 size={11} aria-hidden="true"/>{scale||item.category}</span>}</>
 const series=itemValue(item.details?.series)
 const chips=[
  {label:'Cond.',value:conditionLabel(item.details?.condition)},
  {label:'Série',value:itemValue(item.details?.seriesNumber)},
  {label:'Nº',value:itemValue(item.details?.collectionNumber)}
 ].filter(chip=>chip.value)
 return <>
  <div className="cc-item-visual">{href?<Link className="cc-item-cover" href={href} aria-label={'Ver ficha de '+item.name}>{photo}</Link>:<div className="cc-item-cover">{photo}</div>}</div>
  <div className="cc-item-info">
   <div className="cc-card-eyebrow"><span>{brand||item.category}</span>{actions&&<div className="cc-item-actions">{actions}</div>}</div>
   {title}
   <div className="cc-card-subline">{manufacturer&&<span className="cc-model-make">{manufacturer}</span>}{series&&(seriesHref?<Link className="cc-series-link" href={seriesHref}>{series}</Link>:<span>{series}</span>)}</div>
   <div className="cc-card-footer">
    {chips.length>0&&<div className="cc-mini-chips">{chips.map(chip=><span key={chip.label}>{chip.label} {chip.value}</span>)}</div>}
    <div className="cc-card-signature"><span>{itemValue(item.details?.year)?'CARTELA '+itemValue(item.details?.year):chips.length?'':'COLECIONÁVEL'}</span>{href?<ArrowUpRight size={14} aria-hidden="true"/>:<strong>coollects</strong>}</div>
   </div>
  </div>
 </>
}
