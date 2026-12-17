import { createHash, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { eventAdmin, lookupEvent, pushConfigured } from '@/lib/event-server'
import { eventHref, localToday } from '@/lib/event-agenda'
import { sendWebPush, type SavedSubscription } from '@/lib/push-server'

export const runtime='nodejs'
export const maxDuration=60
const result=(data:object,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}})
type Claim={id:string;event_id:string;user_id:string;visit_date:string;remind_at:string;claim_id:string;attempts:number}
export async function POST(req:Request){
  const token=req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  if(!token)return result({ok:false},401)
  const admin=eventAdmin();if(!admin)return result({ok:false},503)
  const {data:config,error:configError}=await admin.from('event_reminder_scheduler').select('token_hash').eq('singleton',true).single()
  if(configError||!config||typeof config.token_hash!=='string'||!/^[a-f0-9]{64}$/.test(config.token_hash))return result({ok:false},503)
  const expected=Buffer.from(config.token_hash,'hex'),submitted=createHash('sha256').update(token).digest()
  if(!timingSafeEqual(expected,submitted))return result({ok:false},401)
  if(!pushConfigured())return result({ok:false,reason:'push_not_configured'},503)
  const {data,error}=await admin.rpc('claim_due_event_reminders',{p_limit:10})
  if(error)return result({ok:false,reason:'claim_failed'},503)
  const claims=(data||[]) as Claim[]
  async function finish(claim:Claim,status:'pending'|'sent'|'failed'|'cancelled',reason:string|null=null){
    const {error}=await admin!.from('event_reminders').update({
      status,claim_id:null,lease_until:null,last_error:reason,
      updated_at:new Date().toISOString(),next_attempt_at:new Date(Date.now()+5*60000).toISOString(),
    }).eq('id',claim.id).eq('claim_id',claim.claim_id).eq('status','processing')
    if(error)throw error
    return status
  }
  async function processClaim(claim:Claim){
    try{
      const event=await lookupEvent(admin!,claim.event_id)
      if(!event || claim.visit_date<event.start || claim.visit_date>event.end || claim.visit_date<localToday())return await finish(claim,'cancelled','event_unavailable')
      if(Date.now()-Date.parse(claim.remind_at)>12*3600000)return await finish(claim,'failed','reminder_expired')
      const {data:devices,error:devicesError}=await admin!.from('push_subscriptions').select('endpoint,p256dh,auth,user_id').eq('user_id',claim.user_id).limit(20)
      if(devicesError)throw devicesError
      if(!devices?.length)return await finish(claim,'failed','no_devices')
      // Recheck lease; user may have edited or removed the reminder after it was claimed.
      const {data:stillCurrent,error:checkError}=await admin!.from('event_reminders').select('id').eq('id',claim.id).eq('claim_id',claim.claim_id).eq('status','processing').maybeSingle()
      if(checkError)throw checkError
      if(!stillCurrent)return 'superseded'
      const message={title:'Lembrete Coollects',body:event.title.slice(0,150)+' · Confira os detalhes da sua visita.',url:eventHref(event.id),tag:'event-reminder:'+claim.id+':'+claim.remind_at}
      const outcomes=await Promise.all((devices as SavedSubscription[]).map(async device=>{
        const status=await sendWebPush(device,message)
        if(status.status==='expired')await admin!.from('push_subscriptions').delete().eq('user_id',claim.user_id).eq('endpoint',device.endpoint)
        return status.status
      }))
      if(outcomes.includes('sent'))return await finish(claim,'sent')
      if(outcomes.every(status=>status==='expired'))return await finish(claim,'failed','no_devices')
      return await finish(claim,claim.attempts>=3?'failed':'pending','delivery_failed')
    }catch{
      return await finish(claim,claim.attempts>=3?'failed':'pending','temporary_error').catch(()=> 'retry_after_lease')
    }
  }
  // Limit simultaneous provider calls to three reminders.
  const outcomes:string[]=[]
  for(let i=0;i<claims.length;i+=3)outcomes.push(...await Promise.all(claims.slice(i,i+3).map(processClaim)))
  return result({ok:true,claimed:claims.length,sent:outcomes.filter(x=>x==='sent').length,failed:outcomes.filter(x=>['failed','cancelled'].includes(x)).length})
}
