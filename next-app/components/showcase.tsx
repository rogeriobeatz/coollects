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
 const strip=Array.from({length:Math.ceil(8/cards.length)},()=>cards).flat()
 return <div className="showcase" aria-hidden="true" data-moving={cards.length>1}>
  <div className="showcase-wall">
   {[0,1,2,3].map(row=>{
    const shift=row%cards.length
    const ordered=[...strip.slice(shift),...strip.slice(0,shift)]
    return <div key={row} className="showcase-track">
     {[ordered,ordered].map((group,index)=><div key={index} className="showcase-strip">
      {group.map((item,position)=><div className="showcase-tile" key={position}>
       <img src={item.photo} alt="" decoding="async" draggable={false}/>
      </div>)}
     </div>)}
    </div>
   })}
  </div>
 </div>
}
