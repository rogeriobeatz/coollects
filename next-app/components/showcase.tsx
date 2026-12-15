'use client'

import {useEffect,useState} from 'react'

type Exhibit={id:string;name:string;photo:string}

export function Showcase(){
 const [cards,setCards]=useState<Exhibit[]>([])
 useEffect(()=>{
  const controller=new AbortController()
  fetch('/api/showcase',{signal:controller.signal}).then(response=>response.ok?response.json():[]).then(rows=>{
   if(!controller.signal.aborted&&Array.isArray(rows))setCards(rows.filter(row=>typeof row?.photo==='string'))
  }).catch(()=>{})
  return()=>controller.abort()
 },[])
 if(!cards.length)return null
 // Round up to whole copies so the loop always starts at the same card.
 const strip=cards.length>1?Array.from({length:Math.ceil(8/cards.length)},()=>cards).flat():cards
 return <section className="showcase" aria-label="Miniaturas da comunidade" data-moving={cards.length>1}>
  <div className="showcase-track">
   {[strip,...(cards.length>1?[strip]:[])].map((group,index)=><div key={index} className="showcase-strip" aria-hidden={index===1?'true':undefined}>
    {group.map((item,position)=><figure className="showcase-tile" key={position} aria-hidden={position>=cards.length?'true':undefined}>
     <img src={item.photo} alt={item.name} decoding="async" draggable={false}/>
    </figure>)}
   </div>)}
  </div>
 </section>
}
