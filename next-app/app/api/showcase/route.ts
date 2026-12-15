import {createClient} from '@supabase/supabase-js'
import {supabaseConfig} from '@/lib/supabase/config'
import {BUCKET} from '@/lib/catalog'

export const dynamic='force-dynamic'
const reply=(items:unknown[])=>Response.json(items,{headers:{'Cache-Control':'private, no-store'}})

export async function GET(){
 const config=supabaseConfig()
 if(!config)return reply([])
 try{
  // Never inherit the visitor's session or use privileged keys for the showcase.
  const signal=AbortSignal.timeout(3500)
  const db=createClient(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(url,init)=>fetch(url,{...init,signal,cache:'no-store'})}})
  const {data}=await db.from('items').select('id,name,owner_id,photo_path')
   .eq('category','Miniaturas').eq('welcome_featured',true).eq('is_public',true)
   .not('photo_path','is',null).order('created_at',{ascending:false}).limit(24)
  if(!data?.length)return reply([])
  const unique=new Map<string,number>()
  const picks=data.filter(i=>{
   if(!i.photo_path?.startsWith(i.owner_id+'/'))return false
   const n=unique.get(i.owner_id)||0
   unique.set(i.owner_id,n+1)
   return n<3
  }).slice(0,8)
  if(!picks.length)return reply([])
  const {data:photos}=await db.storage.from(BUCKET).createSignedUrls(picks.map(i=>i.photo_path),300)
  return reply(picks.flatMap(({id,name,photo_path})=>{
   const photo=photos?.find(p=>p.path===photo_path)?.signedUrl
   return photo?[{id,name,photo}]:[]
  }))
 }catch{return reply([])}
}
