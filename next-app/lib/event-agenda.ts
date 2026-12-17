export type AgendaEvent = {
  id: string
  title: string
  description: string | null
  category: string
  start: string
  end: string
  startsAt: string | null
  endsAt?: string | null
  venue: string | null
  address: string | null
  city: string
  banner: string | null
  source: string
  ticket: string | null
  price: number | null
  organizer: string | null
}

export const AGENDA_URL = '/explorar/agenda'
export const eventHref = (id: string) => AGENDA_URL + '#evento-' + encodeURIComponent(id)
export const dateAt = (key: string) => new Date(key + 'T12:00:00Z')
export const keyOf = (date: Date) => date.toISOString().slice(0, 10)
export const addDays = (key: string, days: number) => {
  const date = dateAt(key)
  date.setUTCDate(date.getUTCDate() + days)
  return keyOf(date)
}
export const localToday = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value
  return [part('year'), part('month'), part('day')].join('-')
}
const shortDate = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: 'numeric', month: 'short' })
const longDate = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
const fullDate = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', dateStyle: 'full' })
const monthName = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', month: 'long', year: 'numeric' })
export const dayLabel = (day: string) => fullDate.format(dateAt(day))
export const monthLabel = (month: string) => monthName.format(dateAt(month + '-01')).replace(/^./, c => c.toUpperCase())
export const duration = (event: AgendaEvent) => Math.round((dateAt(event.end).getTime() - dateAt(event.start).getTime()) / 86400000) + 1
export const isLong = (event: AgendaEvent) => duration(event) > 7
export const overlaps = (event: AgendaEvent, from: string, to = from) => event.start <= to && event.end >= from
export const marksDay = (event: AgendaEvent, day: string, showLong = false) =>
  overlaps(event, day) && (!isLong(event) || showLong || event.start === day || event.end === day)
export const eventRange = (event: AgendaEvent, full = false) => {
  const formatter = full ? longDate : shortDate
  const start = formatter.format(dateAt(event.start))
  return event.start === event.end ? start : start + ' – ' + formatter.format(dateAt(event.end))
}
export const eventDateLabel = (event: AgendaEvent, today: string) =>
  isLong(event) && overlaps(event, today) ? 'Até ' + shortDate.format(dateAt(event.end)) : eventRange(event)
export const eventColor = (id: string) => {
  // Stable color derived only from ID, independent of sorting and feeds.
  let hash = 2166136261
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619)
  // Avalanche the hash so similar UUID prefixes do not cluster into nearby hues.
  hash ^= hash >>> 16
  hash = Math.imul(hash, 0x85ebca6b)
  hash ^= hash >>> 13
  hash = Math.imul(hash, 0xc2b2ae35)
  hash ^= hash >>> 16
  const unsigned = hash >>> 0
  return 'hsl(' + (unsigned % 360) + ' ' + (66 + (unsigned >>> 9) % 18) + '% ' + (34 + (unsigned >>> 17) % 7) + '%)'
}
const categoryTitles: Record<string, string> = { automotivo: 'Automotivo', motos: 'Motos', diecast: 'Diecast', colecionismo: 'Colecionismo' }
export const categoryLabel = (category: string) => categoryTitles[category.toLowerCase()] || category
export const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const matchSearch = (event: AgendaEvent, query: string) =>
  normalize([event.title, event.venue, event.city, event.category, event.address].filter(Boolean).join(' ')).includes(normalize(query.trim()))
export function weekendRange(today: string) {
  const weekday = dateAt(today).getUTCDay()
  const friday = addDays(today, weekday === 0 ? -2 : 5 - weekday)
  return [friday, addDays(friday, 2)] as const
}
export function sortEvents(events: AgendaEvent[], today: string) {
  return [...events].sort((a, b) => {
    const aEffective = a.start < today ? today : a.start
    const bEffective = b.start < today ? today : b.start
    return aEffective.localeCompare(bEffective) || Number(isLong(a)) - Number(isLong(b)) ||
      (a.startsAt || 'z').localeCompare(b.startsAt || 'z') || a.title.localeCompare(b.title, 'pt-BR') || a.id.localeCompare(b.id)
  })
}
export function previewEvents(events: AgendaEvent[], today: string, limit = 6) {
  const sorted = sortEvents(events.filter(event => event.end >= today), today)
  const punctual = sorted.filter(event => !isLong(event))
  const long = sorted.filter(isLong)
  // Show one in-cartaz event without burying the upcoming weekend.
  if (!punctual.length) return long.slice(0, limit)
  const head = punctual.slice(0, Math.min(2, limit))
  const longHead = long.slice(0, Math.max(0, Math.min(1, limit - head.length)))
  return [...head, ...longHead, ...punctual.slice(head.length), ...long.slice(longHead.length)].slice(0, limit)
}
export function monthInfo(month: string) {
  const [year, number] = month.split('-').map(Number)
  const first = new Date(Date.UTC(year, number - 1, 1))
  const last = new Date(Date.UTC(year, number, 0))
  return {
    offset: first.getUTCDay(), days: last.getUTCDate(), first: keyOf(first), last: keyOf(last),
    previous: keyOf(new Date(Date.UTC(year, number - 2, 1))).slice(0, 7),
    next: keyOf(new Date(Date.UTC(year, number, 1))).slice(0, 7),
  }
}
