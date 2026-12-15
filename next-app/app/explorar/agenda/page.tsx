import type {Metadata} from 'next'
import {createClient} from '@supabase/supabase-js'
import {Screen} from '@/components/screen'

export const metadata:Metadata={title:'Agenda automotiva de Curitiba'}
export const dynamic='force-dynamic'
const zone='America/Sao_Paulo'
const dateKey=(date:Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(date)
const dayLabel=(value:string)=>new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short'}).format(new Date(value+'T12:00:00Z'))

function publicUrl(value:unknown){
 if(typeof value!=='string')return null
 try{const url=new URL(value);return url.protocol==='https:'?url.href:null}catch{return null}
}

async function loadEvents(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY
 if(!url||!key)return null
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
 const now=new Date()
 const today=dateKey(now)
 const end=dateKey(new Date(now.getTime()+60*86400000))
 const {data,error}=await db.from('events').select('id,title,description,category,event_date,end_date,starts_at,venue,address,city,image_url,source_url,ticket_url,price')
  .eq('status','confirmed').eq('state','PR').not('source_url','is',null).lte('event_date',end)
  .or('event_date.gte.'+today+',end_date.gte.'+today).order('event_date').order('starts_at',{nullsFirst:false}).limit(100)
 return error?null:data.filter(row=>publicUrl(row.source_url))
}

export default async function AgendaPage(){
 const events=await loadEvents().catch(()=>null)
 return <Screen active="explorar" backHref="/explorar" compact title="Agenda automotiva" subtitle="">
  <section aria-labelledby="agenda-title" style={{padding:'16px 0 24px'}}>
   <h1 id="agenda-title">Agenda automotiva</h1>
   <p>Curitiba e região metropolitana · próximos 60 dias</p>
   {events===null?<p role="status">A agenda está temporariamente indisponível. Tente novamente mais tarde.</p>
    :events.length===0?<p>Ainda não há eventos confirmados para esse período.</p>
    :<ul style={{display:'grid',gap:14,padding:0,listStyle:'none'}}>{events.map(event=>{
     const banner=publicUrl(event.image_url)
     const source=publicUrl(event.source_url)!
     const ticket=publicUrl(event.ticket_url)
     return <li key={event.id} style={{border:'1px solid #dcd0ee',borderRadius:16,overflow:'hidden',background:'#fff'}}>
      {banner&&<img src={banner} alt="" loading="lazy" style={{width:'100%',aspectRatio:'16/9',objectFit:'cover',display:'block'}}/>}
      <article style={{padding:16}}>
       <small>{dayLabel(event.event_date)}{event.end_date&&event.end_date!==event.event_date?' – '+dayLabel(event.end_date):''}{event.starts_at?' · '+new Intl.DateTimeFormat('pt-BR',{timeZone:zone,hour:'2-digit',minute:'2-digit'}).format(new Date(event.starts_at)):''}{event.category?' · '+event.category:''}</small>
       <h2 style={{margin:'6px 0 8px',fontSize:'1.25rem'}}>{event.title}</h2>
       <p>{[event.venue,event.city].filter(Boolean).join(' · ')}</p>
       {event.address&&<p>{event.address}</p>}
       {event.description&&<p>{event.description}</p>}
       {event.price!=null&&<p>{Number(event.price)===0?'Entrada gratuita':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(event.price)}</p>}
       <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
        <a className="pill-btn" href={source} target="_blank" rel="noopener noreferrer">Ver fonte oficial</a>
        {ticket&&ticket!==source&&<a className="pill-btn secondary" href={ticket} target="_blank" rel="noopener noreferrer">Ingressos</a>}
       </div>
      </article>
     </li>
    })}</ul>}
  </section>
 </Screen>
}
