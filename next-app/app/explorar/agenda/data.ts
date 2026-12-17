import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { addDays, localToday, type AgendaEvent } from '@/lib/event-agenda'

function publicUrl(value: unknown) {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null
  } catch { return null }
}

export async function loadAgenda() {
  const today = localToday()
  const end = addDays(today, 60)
  let events: AgendaEvent[] | null = null
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) return { today, end, events }
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await db.from('events')
      .select('id,title,description,category,event_date,end_date,starts_at,ends_at,venue,address,city,image_url,source_url,ticket_url,price,organizer')
      .eq('status', 'confirmed').eq('state', 'PR').not('source_url', 'is', null)
      .lte('event_date', end).or('event_date.gte.' + today + ',end_date.gte.' + today)
      .order('event_date').order('starts_at', { nullsFirst: false }).limit(100).abortSignal(AbortSignal.timeout(6500))
    if (!error && data) events = data.flatMap(row => {
      const source = publicUrl(row.source_url)
      if (!source) return []
      return [{
        id: String(row.id), title: row.title, description: row.description, category: row.category,
        start: row.event_date, end: row.end_date && row.end_date >= row.event_date ? row.end_date : row.event_date,
        startsAt: row.starts_at, endsAt: row.ends_at, venue: row.venue, address: row.address, city: row.city,
        banner: publicUrl(row.image_url), source, ticket: publicUrl(row.ticket_url),
        price: row.price == null || !Number.isFinite(Number(row.price)) ? null : Number(row.price),
        organizer: row.organizer,
      }]
    })
  } catch { /* Keep Explore available even when events are unavailable. */ }
  return { today, end, events }
}
