import {NextResponse} from 'next/server'
import {BUCKET} from '@/lib/catalog'
import {MAX_PHOTO_BYTES} from '@/lib/photo-limits'
import {createSupabaseServerClient} from '@/lib/supabase/server'
import {isWallpaperStyle,isWallpaperTone,kieWallpaperTask} from '@/lib/wallpaper-models'
import {wallpaperPrompt} from '@/lib/wallpaper-prompt'
import {imageMime,kie,settleWallpaper,wallpaperAdmin,wallpaperBucket,type WallpaperJob} from '@/lib/wallpaper-server'

export const runtime='nodejs'
export const maxDuration=60
const uuid=/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i
const json=(data:object,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error:string,status:number)=>json({error},status)

export async function GET(request:Request) {
 const admin=wallpaperAdmin()
 if(!admin)return json({enabled:false})
 try{
  const db=await createSupabaseServerClient()
  const {data:{user}}=await db.auth.getUser()
  if(!user||user.is_anonymous)return json({enabled:false})
  const {data,error}=await admin.from('wallpaper_jobs').select('*').eq('owner_id',user.id).maybeSingle()
  if(error)return fail('O estúdio está temporariamente indisponível.',503)
  if(!data)return json({enabled:true,job:null})
  let job=data as WallpaperJob
  if(new URL(request.url).searchParams.has('refresh')) {
   try {job=await settleWallpaper(admin,job)} catch {/* The reservation survives a temporary result error. */}
  }
  let image:string|undefined
  if(job.state==='ready'&&job.asset_path&&job.item_id&&new URL(request.url).searchParams.get('item')===job.item_id){
   const {data:signed}=await admin.storage.from(wallpaperBucket).createSignedUrl(job.asset_path,300)
   image=signed?.signedUrl
  }
  return json({enabled:true,job:{id:job.attempt,itemId:job.item_id,state:job.state,startedAt:job.created_at,completedAt:job.completed_at,image}})
 }catch{
  return fail('O estúdio está temporariamente indisponível.',503)
 }
}

export async function POST(request:Request) {
 const admin=wallpaperAdmin()
 if(!admin)return fail('O estúdio está desativado neste ambiente.',503)
 const callback=new URL(request.url).searchParams.get('callback')
 if(callback){
  if(!uuid.test(callback))return fail('Tarefa inválida.',400)
  try{
   const {data,error}=await admin.from('wallpaper_jobs').select('*').eq('attempt',callback).maybeSingle()
   if(error)return fail('Tarefa indisponível.',503)
   if(!data)return fail('Tarefa inexistente.',404)
   if(data.state==='submitting')return fail('Tarefa sendo registrada.',503)
   // The callback only triggers a fresh, authenticated query to Kie.ai.
   await settleWallpaper(admin,data as WallpaperJob)
   return json({ok:true})
  }catch{return fail('Não foi possível confirmar a entrega.',503)}
 }

 let reservation:string|null=null
 let submitted=false
 try {
  const db=await createSupabaseServerClient()
  const {data:{user}}=await db.auth.getUser()
  if(!user||user.is_anonymous)return fail('Entre para criar seu wallpaper.',401)
  if(!request.headers.get('content-type')?.startsWith('application/json'))return fail('Pedido inválido.',415)
  const body=await request.json().catch(()=>null)
  if(typeof body?.itemId!=='string'||!uuid.test(body.itemId)||!isWallpaperStyle(body.style)||!isWallpaperTone(body.tone))return fail('Escolha um item e um estilo válidos.',400)
  const {data:item}=await db.from('items').select('name,brand,category,details,photo_path').eq('id',body.itemId).eq('owner_id',user.id).maybeSingle()
  if(!item||item.category!=='Miniaturas'||!item.photo_path?.startsWith(user.id+'/'))return fail('Escolha uma miniatura sua com foto.',404)
  const {data:photo}=await db.storage.from(BUCKET).download(item.photo_path)
  if(!photo||photo.size>MAX_PHOTO_BYTES)return fail('Não foi possível usar a foto cadastrada.',422)
  const bytes=new Uint8Array(await photo.arrayBuffer())
  const mime=imageMime(bytes)
  if(!mime)return fail('Use uma foto JPG, PNG ou WebP.',422)

  const attempt=crypto.randomUUID()
  const row={owner_id:user.id,item_id:body.itemId,attempt,state:'submitting',created_at:new Date().toISOString(),provider_task:null,asset_path:null,completed_at:null}
  const inserted=await admin.from('wallpaper_jobs').insert(row)
  if(inserted.error){
   if(inserted.error.code!=='23505')throw inserted.error
   const retry=await admin.from('wallpaper_jobs').update(row).eq('owner_id',user.id).eq('state','failed').select('attempt').maybeSingle()
   if(retry.error)throw retry.error
   if(!retry.data)return fail('Sua geração grátis já foi usada ou está em andamento.',409)
  }
  reservation=attempt

  const upload=new FormData()
  const filename=attempt+'.'+(mime==='image/jpeg'?'jpg':mime.split('/')[1])
  upload.append('file',new Blob([bytes],{type:mime}),filename)
  upload.append('fileName',filename)
  upload.append('uploadPath','images/coollects-wallpapers')
  const {downloadUrl}=await kie<{downloadUrl:string}>('https://kieai.redpandaai.co/api/file-stream-upload',{method:'POST',body:upload})
  if(typeof downloadUrl!=='string'||!downloadUrl.startsWith('https://'))throw new Error('UPLOAD_FAILED')

  const host=process.env.VERCEL_ENV==='production'?process.env.VERCEL_PROJECT_PRODUCTION_URL:process.env.VERCEL_URL
  const callbackUrl=host?'https://'+host+'/api/wallpaper?callback='+attempt:undefined
  const prompt=wallpaperPrompt(item,body.style,body.tone)
  submitted=true
  const task=await kie<{taskId:string}>('https://api.kie.ai/api/v1/jobs/createTask',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(kieWallpaperTask(prompt,downloadUrl,callbackUrl))
  })
  if(typeof task.taskId!=='string'||!task.taskId||task.taskId.length>200)throw new Error('TASK_UNKNOWN')
  const pending=await admin.from('wallpaper_jobs').update({state:'pending',provider_task:task.taskId}).eq('attempt',attempt)
  if(pending.error)throw pending.error
  return json({accepted:true},202)
 }catch(error){
  const code=error instanceof Error?error.message:''
  const declined=['KIE_CREDITS','KIE_BUSY','KIE_REJECTED'].includes(code)
  if(reservation)await admin.from('wallpaper_jobs').update({state:submitted&&!declined?'unknown':'failed'}).eq('attempt',reservation).eq('state','submitting')
  if(code==='KIE_CREDITS')return fail('A geração está temporariamente sem créditos no provedor.',503)
  if(code==='KIE_BUSY')return fail('O estúdio está ocupado. Tente novamente em instantes.',429)
  return fail(submitted&&!declined?'O pedido está sem confirmação. Aguarde a verificação antes de tentar novamente.':'Não foi possível iniciar a arte. Sua geração grátis continua disponível.',502)
 }
}
