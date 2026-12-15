import {NextResponse} from 'next/server'
import {BUCKET} from '@/lib/catalog'
import {MAX_PHOTO_BYTES} from '@/lib/photo-limits'
import {createSupabaseServerClient} from '@/lib/supabase/server'
import {isWallpaperModel,kieWallpaperTask} from '@/lib/wallpaper-models'
import {readWallpaperTask,signWallpaperTask} from '@/lib/wallpaper-task'
import {wallpaperPrompt} from '@/lib/wallpaper-prompt'

export const runtime = 'nodejs'
export const maxDuration = 60

const betaPreview = () => process.env.VERCEL_ENV === 'preview'
 && process.env.VERCEL_GIT_COMMIT_REF === 'feat/miniature-wallpaper-studio'
const providerKey = () => process.env.KIE_API_KEY
const lastAttempt = new Map<string,number>()
const waitMs = 60_000
const headers = {'Cache-Control':'private, no-store'}
const json = (data:object,status=200) => NextResponse.json(data,{status,headers})
const fail = (error:string,status:number) => json({error},status)

function mimeOf(bytes: Uint8Array) {
 if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
 if ([137,80,78,71,13,10,26,10].every((value,index)=>bytes[index]===value)) return 'image/png'
 if (Buffer.from(bytes.subarray(0,4)).toString() === 'RIFF' && Buffer.from(bytes.subarray(8,12)).toString() === 'WEBP') return 'image/webp'
 return null
}

export async function GET() {
 let enabled = false
 if (betaPreview() && providerKey()) {
  try {
   const db = await createSupabaseServerClient()
   const {data:{user}} = await db.auth.getUser()
   enabled = Boolean(user?.id)
  } catch {}
 }
 return json({enabled})
}

async function kie<T>(url:string,key:string,init?:RequestInit) {
 const response = await fetch(url,{...init,headers:{...init?.headers,Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(15_000)})
 const payload = await response.json().catch(()=>null) as {code?:number;data?:T}|null
 if (response.status===429 || payload?.code===429) throw new Error('KIE_BUSY')
 if (payload?.code===402 || response.status===402) throw new Error('KIE_CREDITS')
 if (!response.ok || payload?.code!==200 || !payload.data) throw new Error('KIE_ERROR')
 return payload.data
}

async function resultImage(raw: unknown) {
 if (typeof raw!=='string') return fail('A Kie.ai não retornou uma imagem.',502)
 const url = new URL(raw)
 const allowed = ['aiquickdraw.com','redpandaai.co','kie.ai']
 if (url.protocol!=='https:' || url.port || url.username || url.password ||
  !allowed.some(host=>url.hostname===host||url.hostname.endsWith('.'+host))) return fail('O endereço da imagem é inválido.',502)
 const response = await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15_000),cache:'no-store'})
 if (!response.ok || !response.body) return fail('Não foi possível abrir a imagem gerada.',502)
 const reader = response.body.getReader()
 const chunks: Uint8Array[] = []
 let size = 0
 for (;;) {
  const {value,done} = await reader.read()
  if (done) break
  size += value.byteLength
  if (size>4_100_000) {
   await reader.cancel()
   return fail('A imagem gerada excede o tamanho permitido no preview.',502)
  }
  chunks.push(value)
 }
 const bytes = Buffer.concat(chunks)
 const mime = mimeOf(bytes)
 if (!mime) return fail('A Kie.ai retornou um arquivo inválido.',502)
 return new Response(new Uint8Array(bytes),{headers:{...headers,'Content-Type':mime,'X-Content-Type-Options':'nosniff'}})
}

export async function POST(request: Request) {
 const key = providerKey()
 if (!key || !betaPreview()) return fail('A geração com Kie.ai ainda não está habilitada neste ambiente.',503)
 try {
  const db = await createSupabaseServerClient()
  const {data:{user}} = await db.auth.getUser()
  if (!user) return fail('Entre na sua conta para gerar ou consultar a arte.',401)
  if (!request.headers.get('content-type')?.startsWith('application/json')) return fail('Pedido inválido.',415)
  const body = await request.json().catch(()=>null)
  const id = body?.itemId
  if (typeof id!=='string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) return fail('Item inválido.',400)

  if (body.action==='status') {
   const taskId = typeof body.token==='string' && readWallpaperTask(key,body.token,user.id,id)
   if (!taskId) return fail('Esta consulta expirou ou pertence a outra conta.',404)
   const task = await kie<{state:string;resultJson?:string}>('https://api.kie.ai/api/v1/jobs/recordInfo?taskId='+encodeURIComponent(taskId),key)
   if (task.state==='fail') return json({status:'failed'})
   if (['waiting','queuing','generating'].includes(task.state)) return json({status:'pending'})
   if (task.state!=='success') return fail('A Kie.ai retornou um status inesperado.',502)
   return await resultImage(JSON.parse(task.resultJson || '{}').resultUrls?.[0])
  }
  if (body.action!=='generate' || !isWallpaperModel(body.model)) return fail('Selecione um modelo válido.',400)

  const {data:item} = await db.from('items').select('name,brand,category,details,photo_path').eq('id',id).eq('owner_id',user.id).maybeSingle()
  if (!item || item.category!=='Miniaturas' || !item.photo_path?.startsWith(user.id+'/')) return fail('Selecione uma miniatura sua com foto cadastrada.',404)
  const {data:photo} = await db.storage.from(BUCKET).download(item.photo_path)
  if (!photo || photo.size>MAX_PHOTO_BYTES) return fail('Não foi possível usar a foto cadastrada.',422)
  const bytes = new Uint8Array(await photo.arrayBuffer())
  const mime = mimeOf(bytes)
  if (!mime) return fail('A imagem precisa ser JPG, PNG ou WebP.',422)

  const now = Date.now()
  for (const [owner,time] of lastAttempt) if (now-time>=waitMs) lastAttempt.delete(owner)
  if (lastAttempt.has(user.id)) return fail('Aguarde um minuto antes de iniciar outra geração.',429)
  lastAttempt.set(user.id,now)

  const extension = mime==='image/jpeg'?'jpg':mime.split('/')[1]
  const name = crypto.randomUUID()+'.'+extension
  const upload = new FormData()
  upload.append('file',new Blob([bytes],{type:mime}),name)
  upload.append('uploadPath','images/coollects-wallpapers')
  upload.append('fileName',name)
  const {downloadUrl} = await kie<{downloadUrl:string}>('https://kieai.redpandaai.co/api/file-stream-upload',key,{method:'POST',body:upload})
  if (typeof downloadUrl!=='string' || !downloadUrl.startsWith('https://')) return fail('O upload temporário falhou.',502)

  const prompt = wallpaperPrompt({name:item.name,brand:item.brand||'',color:String(item.details?.color||'')})
  const task = await kie<{taskId:string}>('https://api.kie.ai/api/v1/jobs/createTask',key,{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(kieWallpaperTask(body.model,prompt,downloadUrl))
  })
  if (typeof task.taskId!=='string' || !task.taskId || task.taskId.length>200) return fail('A Kie.ai não confirmou o pedido.',502)
  return json({status:'pending',token:signWallpaperTask(key,user.id,id,task.taskId)},202)
 } catch (error) {
  const reason = error instanceof Error?error.message:''
  if (reason==='KIE_BUSY') return fail('A Kie.ai está ocupada. Tente novamente em instantes.',429)
  if (reason==='KIE_CREDITS') return fail('A conta da Kie.ai está sem créditos disponíveis.',402)
  return fail('Não foi possível concluir esta etapa na Kie.ai. Tente novamente.',502)
 }
}
