import {createClient} from '@supabase/supabase-js'
import {supabaseConfig} from './supabase/config'

export const wallpaperBucket = 'coollects-wallpapers'
const assetLimit = 4_100_000

export function wallpaperAdmin() {
 const config=supabaseConfig()
 const role=process.env.SUPABASE_SERVICE_ROLE_KEY
 if (!config || !role || !process.env.KIE_API_KEY) return null
 const preview=process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF==='feat/miniature-wallpaper-studio'
 const production=process.env.VERCEL_ENV==='production'
 if (process.env.WALLPAPER_ENABLED==='0'||(!preview&&!production)) return null
 return createClient(config.url,role,{auth:{persistSession:false,autoRefreshToken:false}})
}

export type WallpaperJob = {
 owner_id:string;item_id:string|null;attempt:string;state:'submitting'|'pending'|'ready'|'failed'|'unknown';
 provider_task:string|null;asset_path:string|null;created_at:string;completed_at:string|null
}
type Admin = NonNullable<ReturnType<typeof wallpaperAdmin>>

export function imageMime(bytes:Uint8Array) {
 if (bytes[0]===255&&bytes[1]===216&&bytes[2]===255) return 'image/jpeg'
 if ([137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)) return 'image/png'
 if (Buffer.from(bytes.subarray(0,4)).toString()==='RIFF'&&Buffer.from(bytes.subarray(8,12)).toString()==='WEBP') return 'image/webp'
 return null
}

export async function kie<T>(url:string, init?:RequestInit) {
 const response=await fetch(url,{...init,headers:{...init?.headers,Authorization:'Bearer '+process.env.KIE_API_KEY},redirect:'error',signal:AbortSignal.timeout(15_000),cache:'no-store'})
 const payload=await response.json().catch(()=>null) as {code?:number;data?:T}|null
 if (payload?.code===402||response.status===402) throw new Error('KIE_CREDITS')
 if (payload?.code===429||response.status===429) throw new Error('KIE_BUSY')
 if (response.status===401 || [400,401,403,422].includes(payload?.code??response.status)) throw new Error('KIE_REJECTED')
 if (!response.ok||payload?.code!==200||!payload.data) throw new Error('KIE_ERROR')
 return payload.data
}

async function resultBytes(raw:unknown) {
 if (typeof raw!=='string') throw new Error('RESULT_MISSING')
 const url=new URL(raw)
 const hosts=['aiquickdraw.com','redpandaai.co','kie.ai']
 if (url.protocol!=='https:'||url.port||url.username||url.password||!hosts.some(host=>url.hostname===host||url.hostname.endsWith('.'+host))) throw new Error('RESULT_HOST')
 const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15_000),cache:'no-store'})
 if (!response.ok||!response.body) throw new Error('RESULT_UNAVAILABLE')
 const chunks:Uint8Array[]=[]
 const reader=response.body.getReader()
 let size=0
 for (;;) {
  const {value,done}=await reader.read()
  if(done)break
  size+=value.byteLength
  if(size>assetLimit){await reader.cancel();throw new Error('RESULT_TOO_LARGE')}
  chunks.push(value)
 }
 return new Uint8Array(Buffer.concat(chunks))
}

export async function settleWallpaper(admin:Admin,job:WallpaperJob):Promise<WallpaperJob> {
 if (job.state!=='pending'||!job.provider_task) return job
 const task=await kie<{state:string;resultJson?:string;completeTime?:number}>('https://api.kie.ai/api/v1/jobs/recordInfo?taskId='+encodeURIComponent(job.provider_task))
 let patch:Partial<WallpaperJob>
 if(task.state==='fail') patch={state:'failed'}
 else if(task.state==='success'){
  const asset=await resultBytes(JSON.parse(task.resultJson||'{}').resultUrls?.[0])
  const mime=imageMime(asset)
  if(!mime)throw new Error('RESULT_INVALID')
  const path=job.owner_id+'/'+job.attempt+'.'+(mime==='image/jpeg'?'jpg':mime.split('/')[1])
  const {error}=await admin.storage.from(wallpaperBucket).upload(path,asset,{upsert:true,contentType:mime})
  if(error)throw error
  const reported=task.completeTime??0
  const finished=reported>=Date.parse(job.created_at)&&reported<=Date.now()?reported:Date.now()
  patch={state:'ready',asset_path:path,completed_at:new Date(finished).toISOString()}
 } else if(['waiting','queuing','generating'].includes(task.state)) return job
 else throw new Error('UNEXPECTED_STATUS')
 const {error}=await admin.from('wallpaper_jobs').update(patch).eq('attempt',job.attempt).eq('state','pending')
 if(error)throw error
 return {...job,...patch}
}
