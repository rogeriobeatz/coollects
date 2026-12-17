import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { eventIdValid, reminderTimestamp, validVisit } from '@/lib/event-calendar'
import { localToday } from '@/lib/event-agenda'
import { eventAdmin, lookupEvent, pushConfigured } from '@/lib/event-server'

export const runtime = 'nodejs'
const reply = (data: object, status=200) => NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}})
const fail = (message: string, status: number) => reply({ok:false,message},status)
async function account() {
  try {
    const db = await createSupabaseServerClient()
    const {data:{user},error} = await db.auth.getUser()
    return error ? null : user
  } catch { return null }
}
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('eventId')
  if (!eventIdValid(id)) return fail('Evento inválido.',400)
  const user=await account(); if (!user) return fail('Entre na sua conta.',401)
  const admin=eventAdmin(); if (!admin) return fail('Lembretes indisponíveis.',503)
  const [reminder,devices]=await Promise.all([
    admin.from('event_reminders').select('id,visit_date,remind_at,status,last_error').eq('user_id',user.id).eq('event_id',id).maybeSingle(),
    admin.from('push_subscriptions').select('endpoint',{head:true,count:'exact'}).eq('user_id',user.id),
  ])
  if (reminder.error || devices.error) return fail('Não foi possível consultar o lembrete.',503)
  return reply({ok:true,reminder:reminder.data,hasDevice:Boolean(devices.count),pushConfigured:pushConfigured()})
}
export async function POST(req: Request) {
  const user=await account(); if (!user) return fail('Entre na sua conta.',401)
  const admin=eventAdmin(); if (!admin || !pushConfigured()) return fail('O envio de notificações está indisponível.',503)
  const input=await req.json().catch(()=>null)
  if (!eventIdValid(input?.eventId) || typeof input?.reminderTime!=='string') return fail('Dados inválidos.',400)
  const at=reminderTimestamp(input.reminderTime)
  if (!at || Date.parse(at)<=Date.now()) return fail('Escolha uma data e hora futuras.',400)
  try {
    const event=await lookupEvent(admin,input.eventId)
    if (!event || !validVisit(event,input.visitDate,localToday())) return fail('Escolha um dia válido da visita.',400)
    // No fabricated event time or reminder after the chosen day.
    if (input.reminderTime.slice(0,10)>input.visitDate) return fail('O lembrete deve ser até o dia da visita.',400)
    const {count,error:deviceError}=await admin.from('push_subscriptions').select('endpoint',{head:true,count:'exact'}).eq('user_id',user.id)
    if (deviceError) return fail('Não foi possível validar seus dispositivos.',503)
    if (!count) return fail('Ative as notificações no celular antes de criar o lembrete.',409)
    const {data,error}=await admin.from('event_reminders').upsert({
      user_id:user.id,event_id:event.id,visit_date:input.visitDate,remind_at:at,status:'pending',
      attempts:0,claim_id:null,lease_until:null,last_error:null,next_attempt_at:at,updated_at:new Date().toISOString(),
    },{onConflict:'user_id,event_id'}).select('id,visit_date,remind_at,status,last_error').single()
    if (error) return fail('Não foi possível salvar o lembrete.',503)
    return reply({ok:true,reminder:data})
  } catch { return fail('Não foi possível salvar o lembrete.',503) }
}
export async function DELETE(req: Request) {
  const user=await account(); if (!user) return fail('Entre na sua conta.',401)
  const admin=eventAdmin(); if (!admin) return fail('Lembretes indisponíveis.',503)
  const id=new URL(req.url).searchParams.get('eventId')
  if (!eventIdValid(id)) return fail('Evento inválido.',400)
  const {error}=await admin.from('event_reminders').delete().eq('user_id',user.id).eq('event_id',id)
  return error ? fail('Não foi possível remover o lembrete.',503) : reply({ok:true})
}
