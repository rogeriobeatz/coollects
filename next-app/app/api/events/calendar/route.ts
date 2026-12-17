import { eventCalendarIcs, eventIdValid, validVisit } from '@/lib/event-calendar'
import { localToday } from '@/lib/event-agenda'
import { eventAdmin, lookupEvent } from '@/lib/event-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams
  const id = params.get('eventId'), visit = params.get('date')
  if (!eventIdValid(id)) return new Response('Evento inválido.', {status:400})
  const admin = eventAdmin()
  if (!admin) return new Response('Agenda indisponível.', {status:503})
  try {
    const event = await lookupEvent(admin, id)
    if (!event) return new Response('Evento não disponível.', {status:404})
    if (!validVisit(event, visit, localToday())) return new Response('Data de visita inválida.', {status:400})
    return new Response(eventCalendarIcs(event, visit), {headers:{
      'Content-Type':'text/calendar; charset=utf-8',
      'Content-Disposition':'attachment; filename="coollects-'+id.slice(0,8)+'-'+visit+'.ics"',
      'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
    }})
  } catch { return new Response('Não foi possível preparar o calendário.', {status:503}) }
}
