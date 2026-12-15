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
  const {data}=await db.rpc('welcome_most_liked_miniatures')
  const picks=(data as {id:string;name:string;owner_id:string;photo_path:string}[]|null)?.filter(item=>
   item.photo_path.startsWith(item.owner_id+'/')
  )??[]
  if(!picks.length)return reply([])
  const {data:photos}=await db.storage.from(BUCKET).createSignedUrls(picks.map(i=>i.photo_path),300)
  return reply(picks.flatMap(({id,name,photo_path})=>{
   const photo=photos?.find(p=>p.path===photo_path)?.signedUrl
   return photo?[{id,name,photo}]:[]
  }).slice(0,8))
 }catch{return reply([])}
}
