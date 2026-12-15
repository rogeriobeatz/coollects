import {NextResponse} from 'next/server'
import {BUCKET} from '@/lib/catalog'
import {MAX_PHOTO_BYTES} from '@/lib/photo-limits'
import {createSupabaseServerClient} from '@/lib/supabase/server'
import {wallpaperPrompt} from '@/lib/wallpaper-prompt'

export const runtime = 'nodejs'
export const maxDuration = 60

// Preview is limited to invited accounts. The provider project controls the global quota.
const lastAttempt = new Map<string, number>()
const waitMs = 60_000
const headers = {'Cache-Control': 'private, no-store'}
const betaOwner = () => process.env.WALLPAPER_AI_USER_ID?.trim()
const providerKey = () => process.env.WALLPAPER_AI_API_KEY || process.env.GEMINI_API_KEY
const fail = (error: string, status: number) => NextResponse.json({error}, {status, headers})

function mimeOf(bytes: Uint8Array) {
 if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
 if ([137,80,78,71,13,10,26,10].every((value,index)=>bytes[index]===value)) return 'image/png'
 if (Buffer.from(bytes.subarray(0,4)).toString() === 'RIFF' && Buffer.from(bytes.subarray(8,12)).toString() === 'WEBP') return 'image/webp'
 return null
}

export async function GET() {
 let enabled = false
 if (betaOwner() && providerKey()) {
  try {
   const db = await createSupabaseServerClient()
   const {data:{user}} = await db.auth.getUser()
   enabled = Boolean(user?.id && user.id === betaOwner())
  } catch {}
 }
 return NextResponse.json({enabled}, {headers})
}

export async function POST(request: Request) {
 const key = providerKey()
 const owner = betaOwner()
 if (!key || !owner) return fail('A geração com IA ainda não está habilitada neste ambiente.', 503)
 try {
  const db = await createSupabaseServerClient()
  const {data: {user}} = await db.auth.getUser()
  if (!user) return fail('Entre na sua conta para gerar a arte.', 401)
  if (user.id !== owner) return fail('O teste de geração ainda não está liberado para esta conta.', 403)
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("Pedido inválido.", 415)
  const length = Number(request.headers.get('content-length'))
  if (!Number.isFinite(length) || length > 1024) return fail('Pedido inválido.', 400)
  const body: unknown = await request.json().catch(()=>null)
  const itemId = body && typeof body === 'object' && 'itemId' in body ? body.itemId : null
  if (typeof itemId !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(itemId)) return fail('Item inválido.', 400)

  const {data: item} = await db.from('items').select('name,brand,category,details,photo_path').eq('id', itemId).eq('owner_id', user.id).maybeSingle()
  if (!item || item.category !== 'Miniaturas' || !item.photo_path?.startsWith(user.id+'/')) return fail('Selecione uma miniatura sua com foto cadastrada.', 404)
  const {data: photo} = await db.storage.from(BUCKET).download(item.photo_path)
  if (!photo || photo.size > MAX_PHOTO_BYTES) return fail('Não foi possível usar a foto cadastrada.', 422)
  const bytes = Buffer.from(await photo.arrayBuffer())
  const mimeType = mimeOf(bytes)
  if (!mimeType) return fail('A imagem precisa ser JPG, PNG ou WebP.', 422)

  const now = Date.now()
  for (const [id,time] of lastAttempt) if (now - time >= waitMs) lastAttempt.delete(id)
  if (lastAttempt.has(user.id)) return fail('Aguarde um minuto antes de gerar outra arte.', 429)
  lastAttempt.set(user.id, now)
  const model = encodeURIComponent(process.env.WALLPAPER_AI_MODEL || 'gemini-2.5-flash-image')
  const provider = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
   method: 'POST',
   headers: {'Content-Type':'application/json','x-goog-api-key':key},
   signal: AbortSignal.timeout(48_000),
   body: JSON.stringify({
    contents: [{role:'user',parts:[
     {text: wallpaperPrompt({name:item.name,brand:item.brand||'',color:String(item.details?.color||'')})},
     {inlineData:{mimeType,data:bytes.toString('base64')}}
    ]}],
    generationConfig:{responseModalities:['IMAGE'],imageConfig:{aspectRatio:'9:16'}}
   })
  })
  if (!provider.ok) return fail(provider.status===429?'A IA está sem capacidade no momento. Tente mais tarde.':'O serviço de imagem não conseguiu gerar a arte.', provider.status===429?429:502)
  const payload = await provider.json() as {candidates?: {content?: {parts?: {thought?: boolean;inlineData?: {data?: string}}[]}}[]}
  const image = payload.candidates?.flatMap(candidate=>candidate.content?.parts||[]).find(part=>!part.thought&&part.inlineData?.data)?.inlineData?.data
  if (!image || image.length > 5_500_000) return fail('A IA não retornou uma imagem utilizável.', 502)
  const output = Buffer.from(image, 'base64')
  const format = mimeOf(output)
  if (!format || output.length > 4_100_000) return fail('A imagem gerada não está em um formato utilizável.', 502)
  return new Response(new Uint8Array(output),{headers:{...headers,'Content-Type':format,'X-Content-Type-Options':'nosniff'}})
 } catch (error) {
  if (error instanceof Error && error.name === 'TimeoutError') return fail('A geração demorou mais que o previsto. Tente de novo em um minuto.', 504)
  return fail('Não foi possível gerar o papel de parede agora.', 502)
 }
}
