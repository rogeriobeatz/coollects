import 'server-only'
import { createClient } from '@supabase/supabase-js'
import type { AgendaEvent } from './event-agenda'

export function eventAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  return url && key ? createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}) : null
}
export const pushConfigured = () => Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)
export async function lookupEvent(admin: NonNullable<ReturnType<typeof eventAdmin>>, id: string): Promise<AgendaEvent | null> {
  const { data, error } = await admin.from('events').select('id,title,description,category,event_date,end_date,starts_at,ends_at,venue,address,city,source_url,ticket_url,price,organizer')
    .eq('id',id).eq('status','confirmed').eq('state','PR').maybeSingle()
  if (error) throw error
  if (!data) return null
  try { if (new URL(data.source_url).protocol !== 'https:') return null } catch { return null }
  return {
    id:data.id,title:data.title,description:data.description,category:data.category,
    start:data.event_date,end:data.end_date && data.end_date >= data.event_date ? data.end_date : data.event_date,
    startsAt:data.starts_at,endsAt:data.ends_at,venue:data.venue,address:data.address,city:data.city,
    banner:null,source:data.source_url,ticket:data.ticket_url,price:data.price,organizer:data.organizer,
  }
}
