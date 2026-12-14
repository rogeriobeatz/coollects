'use client'
import {useEffect,useState} from 'react'
import {getBrowserClient} from '@/lib/supabase/client'
type Banner={id:string;image_path:string;target_url:string;sort_order:number}
export function HomeBannerCarousel(){
 const [banners,setBanners]=useState<Banner[]>([])
 const [active,setActive]=useState(0)
 useEffect(()=>{
  const db=getBrowserClient();if(!db)return
  let alive=true
  void db.from('coollects_banners').select('id,image_path,target_url,sort_order').eq('is_active',true).order('sort_order',{ascending:true}).order('created_at',{ascending:false}).then(({data,error})=>{
   if(alive&&!error)setBanners((data||[]) as Banner[])
  }).catch(()=>{})
  return()=>{alive=false}
 },[])
 useEffect(()=>{
  if(banners.length<2)return
  const timer=window.setInterval(()=>setActive(index=>(index+1)%banners.length),5000)
  return()=>window.clearInterval(timer)
 },[banners.length])
 if(!banners.length)return null
 const db=getBrowserClient()
 if(!db)return null
 const banner=banners[active]
 const image=db.storage.from('coollects-banners').getPublicUrl(banner.image_path).data.publicUrl
 return <section className="home-ad-carousel" aria-label="Publicidade de parceiros">
  <a className="home-ad-slide" href={banner.target_url} aria-label="Abrir anúncio do parceiro">
   <img src={image} alt="" loading={active===0?'eager':'lazy'} decoding="async"/>
   <span className="home-ad-label">Publicidade</span>
  </a>
  {banners.length>1&&<div className="home-ad-dots" aria-label={'Banner '+(active+1)+' de '+banners.length}>
   {banners.map((item,index)=><button key={item.id} type="button" className={index===active?'is-active':''} aria-label={'Mostrar banner '+(index+1)} aria-current={index===active?'true':undefined} onClick={()=>setActive(index)}/>)}
  </div>}
 </section>
}
