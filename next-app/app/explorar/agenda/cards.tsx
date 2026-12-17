'use client'

import { useState, type CSSProperties } from 'react'
import { CalendarDays, CarFront, ChevronRight, MapPin, Bike, Package, Bookmark, Check, Bell } from 'lucide-react'
import { categoryLabel, eventColor, eventDateLabel, eventHref, isLong, overlaps, previewEvents, type AgendaEvent } from '@/lib/event-agenda'
import Link from 'next/link'
import './agenda.css'

export function eventStyle(event: AgendaEvent): CSSProperties {
  return { '--event-color': eventColor(event.id) } as CSSProperties
}
export function EventArt({ event }: { event: AgendaEvent }) {
  const [failed, setFailed] = useState(false)
  const Glyph = event.category === 'automotivo' ? CarFront : event.category === 'motos' ? Bike : event.category === 'diecast' || event.category === 'colecionismo' ? Package : CalendarDays
  return <div className="event-art" style={eventStyle(event)}>
    {event.banner && !failed
      ? <img src={event.banner} alt="" loading="lazy" onError={() => setFailed(true)} />
      : <div className="event-fallback" aria-hidden="true"><Glyph size={58} strokeWidth={1.5} /><span>{categoryLabel(event.category)}</span></div>}
  </div>
}

export function EventCard({ event, today, compact = false, inAgenda = false, saved = false, going = false, reminder = false }: { event: AgendaEvent; today: string; compact?: boolean; inAgenda?: boolean; saved?: boolean; going?: boolean; reminder?:boolean }) {
  const active = isLong(event) && overlaps(event, today)
  const href = inAgenda ? eventHref(event.id).slice(eventHref(event.id).indexOf('#')) : eventHref(event.id)
  const content = <>
    <EventArt key={event.banner || event.id} event={event} />
    <div className="event-card-body">
      <span className="event-date"><i aria-hidden="true" />{active && 'Em cartaz · '}{eventDateLabel(event, today)}</span>
      <strong className="event-card-title">{event.title}</strong>
      <span className="event-location"><MapPin size={14} aria-hidden="true" /><span>{[event.venue, event.city].filter(Boolean).join(' · ')}</span></span>
      {!compact && <span className="event-card-meta">{categoryLabel(event.category)}{event.price === 0 && ' · Gratuito'}{saved && <Bookmark size={14} aria-label="Salvo" fill="currentColor" />}{going && <Check size={14} aria-label="Pretendo ir" />}{reminder && <Bell size={14} aria-label="Lembrete" />}<ChevronRight size={16} aria-hidden="true" /></span>}
    </div>
  </>
  return inAgenda
    ? <a className={'event-card' + (compact ? ' event-card-compact' : '')} style={eventStyle(event)} href={href}>{content}</a>
    : <Link className={'event-card' + (compact ? ' event-card-compact' : '')} style={eventStyle(event)} href={href}>{content}</Link>
}

export function EventPreview({ events, today }: { events: AgendaEvent[] | null; today: string }) {
  const upcoming = previewEvents(events || [], today)
  return <section className="event-preview" aria-labelledby="upcoming-events-title">
    <div className="event-section-header">
      <div><h2 id="upcoming-events-title">Próximos eventos</h2><span className="event-region"><MapPin size={13} aria-hidden="true" />Curitiba e região</span></div>
      <Link href="/explorar/agenda" className="event-text-link">Ver todos <ChevronRight size={16} aria-hidden="true" /></Link>
    </div>
    {upcoming.length > 0 ? <div className="event-rail" aria-label="Próximos eventos">
      {upcoming.map(event => <EventCard key={event.id} event={event} today={today} compact />)}
    </div> : <Link className="event-preview-empty" href="/explorar/agenda">
      <CalendarDays size={23} aria-hidden="true" /><span>{events === null ? 'Consultar agenda' : 'Nenhum evento confirmado por enquanto'}</span><ChevronRight size={18} aria-hidden="true" />
    </Link>}
  </section>
}
