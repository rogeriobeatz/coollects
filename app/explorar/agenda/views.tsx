'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Bell, Bookmark, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Compass, ExternalLink, MapPin, Navigation, Search, Share2, SlidersHorizontal, Ticket, X } from 'lucide-react'
import { EventArt, EventCard, eventStyle } from './cards'
import { useEventPreferences } from './preferences'
import { EventScheduleActions } from './schedule-actions'
import { addDays, categoryLabel, dayLabel, eventDateLabel, eventHref, eventRange, isLong, marksDay, matchSearch, monthInfo, monthLabel, overlaps, sortEvents, weekendRange, type AgendaEvent } from '@/lib/event-agenda'
import { signInHref } from '@/lib/social'
import './agenda.css'

type Mode = 'discover' | 'calendar' | 'saved'
type Period = 'all' | 'weekend' | 'week' | 'month'
const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const modes = [{ id: 'discover', label: 'Descobrir', Icon: Compass }, { id: 'calendar', label: 'Calendário', Icon: CalendarDays }, { id: 'saved', label: 'Salvos', Icon: Bookmark }] as const
const periods = [{ id: 'all', label: 'Todos' }, { id: 'weekend', label: 'Fim de semana' }, { id: 'week', label: '7 dias' }, { id: 'month', label: '30 dias' }] as const

function EventRow({ event, today, saved, going, reminder }: { event: AgendaEvent; today: string; saved: boolean; going: boolean; reminder: boolean }) {
  return <a className="event-row" href={'#evento-' + encodeURIComponent(event.id)} style={eventStyle(event)}>
    <EventArt key={event.banner || event.id} event={event} />
    <span className="event-row-content">
      <span className="event-date"><i aria-hidden="true" />{eventDateLabel(event, today)}</span>
      <strong>{event.title}</strong>
      <span className="event-location">{[event.venue, event.city].filter(Boolean).join(' · ')}</span>
      {(saved || going || reminder) && <span className="event-row-flags">{saved && <span><Bookmark size={13} fill="currentColor" /> Salvo</span>}{going && <span><Check size={13} /> Pretendo ir</span>}{reminder && <span><Bell size={13} /> Lembrete</span>}</span>}
    </span>
    <ChevronRight size={18} aria-hidden="true" />
  </a>
}

function EventDetail({ event, today, preferences }: { event: AgendaEvent; today: string; preferences: ReturnType<typeof useEventPreferences> }) {
  const [notice, setNotice] = useState('')
  const saved = preferences.has(event.id, 'saved')
  const going = preferences.has(event.id, 'going')
  const time = event.startsAt ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date(event.startsAt)) : null
  const location = [event.venue, event.address, event.city, 'PR', 'Brasil'].filter(Boolean).join(', ')
  async function share() {
    const url = new URL(eventHref(event.id), window.location.origin).href
    try {
      if (navigator.share) await navigator.share({ title: event.title, url })
      else if (navigator.clipboard) { await navigator.clipboard.writeText(url); setNotice('Link copiado!') }
      else setNotice('Copie o endereço desta página para compartilhar.')
    } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) setNotice('Não foi possível compartilhar. Copie o endereço da página.') }
  }
  return <article className="event-detail" style={eventStyle(event)}>
    <a href="#agenda" className="event-text-link event-back"><ArrowLeft size={19} aria-hidden="true" /> Todos os eventos</a>
    <EventArt key={event.banner || event.id} event={event} />
    <p className="event-date"><i aria-hidden="true" />{categoryLabel(event.category)}{isLong(event) && overlaps(event, today) ? ' · Em cartaz' : ''}</p>
    <h1 tabIndex={-1} id="event-detail-heading">{event.title}</h1>
    <div className="event-detail-info">
      <div><CalendarDays size={20} aria-hidden="true" /><span><strong>{eventRange(event, true)}</strong><small>{isLong(event) ? 'Período do evento' : 'Data do evento'}</small></span></div>
      {time && <div><Clock size={20} aria-hidden="true" /><span><strong>{time}</strong><small>Horário de início informado</small></span></div>}
      <div><MapPin size={20} aria-hidden="true" /><span><strong>{event.venue || event.city}</strong><small>{[event.address, event.city, 'PR'].filter(Boolean).join(' · ')}</small></span></div>
      {event.price != null && <div><Ticket size={20} aria-hidden="true" /><span><strong>{event.price === 0 ? 'Entrada gratuita' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(event.price)}</strong><small>Valor informado</small></span></div>}
    </div>
    <div className="event-detail-actions">
      <button type="button" aria-pressed={saved} disabled={!preferences.ready || Boolean(preferences.pending)} onClick={() => void preferences.toggle(event.id, 'saved')}><Bookmark size={20} fill={saved ? 'currentColor' : 'none'} />{saved ? 'Salvo' : 'Salvar'}</button>
      <a href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location)} target="_blank" rel="noopener noreferrer"><Navigation size={20} />Como chegar</a>
      <button type="button" onClick={() => void share()}><Share2 size={20} />Compartilhar</button>
    </div>
    <EventScheduleActions key={event.id+String(preferences.user)} event={event} today={today} user={preferences.user} onChange={preferences.retry} />
    <button type="button" className="event-primary" aria-pressed={going} disabled={!preferences.ready || Boolean(preferences.pending)} onClick={() => void preferences.toggle(event.id, 'going')}><Check size={19} />{going ? 'Pretendo ir · marcado' : 'Pretendo ir'}</button>
    {preferences.user === null && <p className="event-muted"><a className="event-text-link" href={signInHref(eventHref(event.id))}>Entre na sua conta</a> para salvar ou marcar interesse.</p>}
    {preferences.user && <p className="event-muted">Seu interesse é privado. Não é uma confirmação de presença ou reserva de ingresso.</p>}
    {notice && <p role="status" className="event-muted">{notice}</p>}
    {event.description && <section className="event-description"><h2>Sobre o evento</h2><p>{event.description}</p></section>}
    {event.organizer && <p className="event-muted">Organização: {event.organizer}</p>}
    <div className="event-source-links">
      {event.ticket && event.ticket !== event.source && <a className="event-primary" href={event.ticket} target="_blank" rel="noopener noreferrer">Ingressos <ExternalLink size={16} /></a>}
      <a className="event-outline" href={event.source} target="_blank" rel="noopener noreferrer">Site oficial <ExternalLink size={16} /></a>
    </div>
  </article>
}

export function AgendaViews({ today, end, events }: { today: string; end: string; events: AgendaEvent[] | null }) {
  const [mode, setMode] = useState<Mode>('discover')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [period, setPeriod] = useState<Period>('all')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [day, setDay] = useState<string | null>(null)
  const [showLong, setShowLong] = useState(false)
  const [calendarFiltersOpen, setCalendarFiltersOpen] = useState(false)
  const [detail, setDetail] = useState<string | null>(null)
  const [invalidDetail, setInvalidDetail] = useState(false)
  const previousDetail = useRef<string | null>(null)
  const originLink = useRef<HTMLElement | null>(null)
  const all = useMemo(() => sortEvents(events || [], today), [events, today])
  const preferences = useEventPreferences(all.map(event => event.id))
  const categories = Array.from(new Set(all.map(event => event.category)))
  const [friday, sunday] = weekendRange(today)
  const filtered = all.filter(event => (category === 'all' || event.category === category) && matchSearch(event, query) &&
    (mode === 'calendar' || period === 'all' || (period === 'weekend' ? overlaps(event, friday, sunday) : overlaps(event, today, addDays(today, period === 'week' ? 6 : 29)))))
  const info = monthInfo(month)
  const monthEvents = filtered.filter(event => overlaps(event, day || info.first, day || info.last))
  const activeDetail = all.find(event => event.id === detail)

  useEffect(() => {
    const sync = () => {
      const hash = window.location.hash
      if (!hash.startsWith('#evento-')) { setDetail(null); setInvalidDetail(false); return }
      try {
        const id = decodeURIComponent(hash.slice('#evento-'.length))
        if (all.some(event => event.id === id)) { setDetail(id); setInvalidDetail(false) }
        else { setDetail(null); setInvalidDetail(true) }
      } catch { setDetail(null); setInvalidDetail(true) }
    }
    const remember = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#evento-"]') : null
      if (target) originLink.current = target
    }
    sync()
    document.addEventListener('click', remember)
    window.addEventListener('hashchange', sync)
    return () => { document.removeEventListener('click', remember); window.removeEventListener('hashchange', sync) }
  }, [all])
  useEffect(() => {
    if (detail) {
      document.getElementById('event-detail-heading')?.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'instant' })
    } else if (previousDetail.current) {
      const selector = 'a[href="#evento-' + CSS.escape(encodeURIComponent(previousDetail.current)) + '"]'
      const link = (originLink.current?.isConnected ? originLink.current : document.querySelector<HTMLElement>(selector))
      ;(link || document.getElementById('agenda-heading'))?.focus({ preventScroll: false })
    }
    previousDetail.current = detail
  }, [detail])

  const preferenceWarning = preferences.error && <div className="event-notice" role="alert">{preferences.error} {!preferences.ready && <button type="button" onClick={preferences.retry}>Tentar novamente</button>}</div>
  const card = (event: AgendaEvent) => <EventCard key={event.id} inAgenda event={event} today={today} saved={preferences.has(event.id, 'saved')} going={preferences.has(event.id, 'going')} reminder={preferences.hasReminder(event.id)} />
  const row = (event: AgendaEvent) => <EventRow key={event.id} event={event} today={today} saved={preferences.has(event.id, 'saved')} going={preferences.has(event.id, 'going')} reminder={preferences.hasReminder(event.id)} />
  const eventList = (title: string, entries: AgendaEvent[], style: 'cards' | 'rows' = 'rows') => entries.length > 0 &&
    <section className="event-list-section"><h2>{title}</h2><div className={style === 'cards' ? 'event-discover-grid' : 'event-list'}>{entries.map(style === 'cards' ? card : row)}</div></section>
  if (activeDetail) return <div className="agenda-shell">{preferenceWarning}<EventDetail event={activeDetail} today={today} preferences={preferences} /></div>
  const weekend = filtered.filter(event => !isLong(event) && overlaps(event, friday, sunday))
  const upcoming = filtered.filter(event => !isLong(event) && !weekend.some(w => w.id === event.id))
  const ongoing = filtered.filter(event => isLong(event) && overlaps(event, today))
  const futureLong = filtered.filter(event => isLong(event) && event.start > today)
  const saved = filtered.filter(event => preferences.has(event.id, 'saved') || preferences.has(event.id, 'going') || preferences.hasReminder(event.id))
  return <section className="agenda-shell" id="agenda" aria-labelledby="agenda-heading">
    <header className="agenda-heading">
      <div><h1 id="agenda-heading" tabIndex={-1}>Eventos</h1>
      <span className="event-region"><MapPin size={15} aria-hidden="true" />Curitiba e região · próximos 60 dias</span></div>
      {mode === 'calendar' && <button className="event-filter-toggle" type="button" aria-expanded={calendarFiltersOpen} aria-controls="event-calendar-filters" onClick={() => setCalendarFiltersOpen(open => !open)}><SlidersHorizontal size={17} aria-hidden="true" />Filtros{(query || category !== 'all' || showLong) && <i aria-label="Filtros ativos" />}</button>}
    </header>
    {invalidDetail && <p className="event-notice" role="status">Este evento não está disponível na agenda atual.</p>}
    {events === null ? <div className="event-empty" role="status"><CalendarDays size={30} /><strong>A agenda está temporariamente indisponível.</strong><a href="/explorar/agenda" className="event-text-link">Tentar novamente</a></div> : <>
      <div className="event-switch" role="group" aria-label="Visualização dos eventos">
        {modes.map(({ id, label, Icon }) => <button type="button" key={id} aria-pressed={mode === id} onClick={() => setMode(id)}><Icon size={17} aria-hidden="true" />{label}</button>)}
      </div>
      <div id="event-calendar-filters" hidden={mode === 'calendar' && !calendarFiltersOpen}>
      <div className="event-search"><Search size={19} aria-hidden="true" /><input aria-label="Buscar eventos" placeholder="Evento, local ou cidade" maxLength={100} value={query} onChange={e => setQuery(e.target.value)} />{query && <button type="button" aria-label="Limpar busca" onClick={() => setQuery('')}><X size={18} /></button>}</div>
      <div className="event-chips" role="group" aria-label="Categoria">
        <button type="button" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>Todas</button>
        {categories.map(c => <button type="button" key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>{categoryLabel(c)}</button>)}
      </div>
      {mode !== 'calendar' && <div className="event-chips event-periods" role="group" aria-label="Período">
        {periods.map(p => <button type="button" key={p.id} aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>{p.label}</button>)}
      </div>}
      {mode === 'calendar' && <label className="event-calendar-toggle"><input type="checkbox" checked={showLong} onChange={e => setShowLong(e.target.checked)} /><span>Marcar todos os dias das exposições</span></label>}
      </div>
      {preferenceWarning}
      {mode === 'discover' && <>
        {eventList('Neste fim de semana', weekend, 'cards')}
        {eventList('Em cartaz', ongoing)}
        {eventList('Próximos encontros', upcoming)}
        {eventList('Exposições e eventos de longa duração', futureLong)}
        {!filtered.length && <div className="event-empty" role="status"><CalendarDays size={28} /><strong>Nenhum evento encontrado</strong>{all.length > 0 && <button type="button" className="event-text-link" onClick={() => { setQuery(''); setCategory('all'); setPeriod('all') }}>Limpar filtros</button>}</div>}
      </>}
      {mode === 'calendar' && <>
        <div className="event-calendar">
          <div className="event-month-heading">
            <button type="button" aria-label="Mês anterior" disabled={info.previous < today.slice(0, 7)} onClick={() => { setMonth(info.previous); setDay(null) }}><ChevronLeft size={21} /></button>
            <strong aria-live="polite">{monthLabel(month)}</strong>
            <button type="button" aria-label="Próximo mês" disabled={info.next > end.slice(0, 7)} onClick={() => { setMonth(info.next); setDay(null) }}><ChevronRight size={21} /></button>
          </div>
          <div className="event-calendar-grid">
            {weekdays.map(w => <span key={w} className="event-weekday">{w}</span>)}
            {Array.from({ length: info.offset }, (_, i) => <span key={'empty-' + i} />)}
            {Array.from({ length: info.days }, (_, i) => {
              const date = month + '-' + String(i + 1).padStart(2, '0')
              const marked = filtered.filter(event => marksDay(event, date, showLong))
              const total = filtered.filter(event => overlaps(event, date)).length
              return <button key={date} type="button" className="event-day" disabled={date < today || date > end}
                aria-current={date === today ? 'date' : undefined} aria-pressed={day === date}
                aria-label={dayLabel(date) + ', ' + total + (total === 1 ? ' evento' : ' eventos') + (marked.length !== total ? ', incluindo exposições em cartaz' : '')}
                onClick={() => setDay(day === date ? null : date)}>
                <span>{i + 1}</span><span className="event-day-marks" aria-hidden="true">{marked.slice(0, 3).map(event => <i key={event.id} style={eventStyle(event)} />)}{marked.length > 3 && <small>+{marked.length - 3}</small>}</span>
              </button>
            })}
          </div>
          <div className="event-calendar-key"><span><i className="event-today-key" />Hoje</span><span><i className="event-selected-key" />Selecionado</span><span>Cor = evento</span></div>
          {filtered.some(event => isLong(event) && overlaps(event, info.first, info.last)) && !showLong && <p className="event-calendar-hint">Exposições longas: abertura e encerramento.</p>}
        </div>
        <div className="event-section-header event-selected-heading"><h2>{day ? dayLabel(day) : 'Eventos do mês'}</h2>
          {day ? <button className="event-text-link" type="button" onClick={() => setDay(null)}>Ver mês</button> : <button className="event-text-link" type="button" onClick={() => { setMonth(today.slice(0, 7)); setDay(today) }}>Hoje</button>}
        </div>
        <div className="event-list">{monthEvents.filter(event => !isLong(event)).map(row)}</div>
        {!monthEvents.some(event => !isLong(event)) && <p className="event-muted" role="status">Nenhum encontro {day ? 'neste dia' : 'neste mês'}.</p>}
        {eventList('Exposições e eventos de longa duração', monthEvents.filter(isLong))}
      </>}
      {mode === 'saved' && (preferences.user === undefined ? <p className="event-muted" role="status">Carregando sua agenda…</p> : preferences.user === null ? <div className="event-empty"><Bookmark size={29} /><strong>Entre para montar sua agenda pessoal</strong><p>Salve eventos e marque os encontros que pretende visitar.</p><a className="event-text-link" href={signInHref('/explorar/agenda')}>Entrar</a></div> :
        !preferences.ready ? <p role="status" className="event-muted">{preferences.error ? 'Não foi possível carregar a agenda pessoal.' : 'Carregando sua agenda…'}</p> :
        saved.length ? <div className="event-list-section"><div className="event-list">{saved.map(row)}</div></div> : <div className="event-empty"><Bookmark size={29} /><strong>Nenhum evento nesta seleção</strong><button type="button" className="event-text-link" onClick={() => { setMode('discover'); setCategory('all'); setQuery(''); setPeriod('all') }}>Descobrir eventos</button></div>)}
    </>}
  </section>
}
