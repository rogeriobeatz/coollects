import { addDays, eventHref, localToday, type AgendaEvent } from './event-agenda'

export const EVENT_ZONE = 'America/Sao_Paulo'
export const EVENT_ORIGIN = 'https://coollects.com.br'
export const eventIdValid = (id: unknown): id is string => typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
export function validDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
export const firstVisitDate = (event: AgendaEvent, today: string) => event.start > today ? event.start : today
export const validVisit = (event: Pick<AgendaEvent, 'start' | 'end'>, visit: unknown, today: string): visit is string =>
  validDateKey(visit) && visit >= today && visit >= event.start && visit <= event.end
const timeKey = (time: string) => new Date(time).toISOString().replace(/[-:]|\.\d{3}/g, '')
const dateKey = (date: string) => date.replace(/-/g, '')
const validTimestamp = (value: string | null | undefined): value is string => Boolean(value && Number.isFinite(Date.parse(value)))
export function visitTimes(event: AgendaEvent, visit: string) {
  const start = validTimestamp(event.startsAt) && localToday(new Date(event.startsAt)) === visit ? event.startsAt : null
  const end = start && validTimestamp(event.endsAt) && localToday(new Date(event.endsAt)) === visit && Date.parse(event.endsAt) > Date.parse(start) ? event.endsAt : null
  return { start, end }
}
export function eventLocation(event: AgendaEvent) {
  return [event.venue, event.address, event.city, 'PR', 'Brasil'].filter(Boolean).join(', ')
}
function description(event: AgendaEvent) {
  return [event.description?.slice(0, 2500), 'Evento no Coollects: ' + EVENT_ORIGIN + eventHref(event.id), 'Fonte: ' + event.source].filter(Boolean).join('\n\n')
}
// RFC 5545 TEXT escaping and UTF-8 line folding at 75 octets.
export function escapeCalendarText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|\n|\r/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
}
function foldLine(line: string) {
  const encoder = new TextEncoder()
  const result: string[] = []
  let current = '', bytes = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    if (bytes + size > 75) { result.push(current); current = ' '; bytes = 1 }
    current += char; bytes += size
  }
  result.push(current)
  return result.join('\r\n')
}
export function eventCalendarIcs(event: AgendaEvent, visit: string, now = new Date()) {
  const { start, end } = visitTimes(event, visit)
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Coollects//Agenda//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', 'UID:' + escapeCalendarText(event.id + '-' + visit + '@coollects.com.br'), 'DTSTAMP:' + timeKey(now.toISOString()),
    start ? 'DTSTART:' + timeKey(start) : 'DTSTART;VALUE=DATE:' + dateKey(visit),
    ...(start ? (end ? ['DTEND:' + timeKey(end)] : []) : ['DTEND;VALUE=DATE:' + dateKey(addDays(visit, 1))]),
    'SUMMARY:' + escapeCalendarText(event.title), 'LOCATION:' + escapeCalendarText(eventLocation(event)),
    'DESCRIPTION:' + escapeCalendarText(description(event)), 'URL:' + EVENT_ORIGIN + eventHref(event.id),
    'END:VEVENT', 'END:VCALENDAR',
  ]
  return lines.map(foldLine).join('\r\n') + '\r\n'
}
export function googleCalendarUrl(event: AgendaEvent, visit: string) {
  const { start, end } = visitTimes(event, visit)
  const dates = start ? timeKey(start) + '/' + timeKey(end || start) : dateKey(visit) + '/' + dateKey(addDays(visit, 1))
  const query = new URLSearchParams({ action: 'TEMPLATE', text: event.title, dates, details: description(event), location: eventLocation(event), ctz: EVENT_ZONE })
  return 'https://calendar.google.com/calendar/render?' + query.toString()
}
export const calendarFileHref = (id: string, visit: string) => '/api/events/calendar?' + new URLSearchParams({ eventId: id, date: visit }).toString()

// Dates typed into this UI are Curitiba wall clock, independent of the device zone.
export function curitibaInput(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: EVENT_ZONE, year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit', hourCycle:'h23' }).formatToParts(date)
  const p = (type: Intl.DateTimeFormatPartTypes) => parts.find(v => v.type === type)?.value || ''
  return p('year')+'-'+p('month')+'-'+p('day')+'T'+p('hour')+':'+p('minute')
}
export function reminderTimestamp(input: string) {
  // Curitiba currently uses UTC-03; verify round-trip to prevent normalized invalid dates.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input)) return null
  const d = new Date(input + ':00-03:00')
  return Number.isFinite(d.getTime()) && curitibaInput(d) === input ? d.toISOString() : null
}
export function reminderOptions(event: AgendaEvent, visit: string, now = new Date()) {
  const start = visitTimes(event, visit).start
  const options = [
    { label: '1 dia antes · 9h', value: addDays(visit, -1) + 'T09:00' },
    ...(start ? [{ label: '1 hora antes', value: curitibaInput(new Date(Date.parse(start) - 3600000)) }] : [{label: 'No dia · 9h', value: visit + 'T09:00'}]),
    { label: 'No dia · 8h', value: visit + 'T08:00' },
  ]
  return options.filter(o => {
    const at = reminderTimestamp(o.value)
    return at && Date.parse(at) > now.getTime()
  })
}
export const reminderLabel = (at: string) => new Intl.DateTimeFormat('pt-BR', { timeZone:EVENT_ZONE,day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit' }).format(new Date(at))
