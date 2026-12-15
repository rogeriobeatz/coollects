'use client'

import { useState, type ReactNode } from 'react'

const modes = ['Mês', 'Lista', 'Cards'] as const
const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dateLabel = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' })
const keyOf = (date: Date) => date.toISOString().slice(0, 10)

type Event = { id: string; title: string; start: string; end: string; banner: string | null; content: ReactNode }

export function AgendaViews({ today, end, events }: { today: string; end: string; events: Event[] }) {
  const [mode, setMode] = useState<(typeof modes)[number]>('Mês')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [day, setDay] = useState<string | null>(null)
  const [year, number] = month.split('-').map(Number)
  const first = new Date(Date.UTC(year, number - 1, 1))
  const shift = (offset: number) => keyOf(new Date(Date.UTC(year, number - 1 + offset, 1))).slice(0, 7)
  const last = keyOf(new Date(Date.UTC(year, number, 0)))
  const visible = mode !== 'Mês' ? events : events.filter(event =>
    day ? event.start <= day && event.end >= day : event.start <= last && event.end >= month + '-01'
  )

  return <div className="agenda-views">
    <style>{`
      .agenda-views button { font: inherit; cursor: pointer; color: #402267; }
      .agenda-switch, .agenda-month { display:flex; align-items:center; gap:8px; margin:16px 0; }
      .agenda-switch button, .agenda-month button { border:1px solid #ded3ed; background:#fff; border-radius:10px; padding:8px 12px; }
      .agenda-views button[aria-pressed=true] { background:#6025b9; color:white; border-color:#6025b9; }
      .agenda-month { justify-content:space-between; text-align:center; text-transform:capitalize; }
      .agenda-views button:disabled { opacity:.4; cursor:default; }
      .agenda-month-grid { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:4px; text-align:center; }
      .agenda-day { min-height:44px; display:grid; place-content:center; gap:2px; border:1px solid #ded3ed; border-radius:8px; background:#fff; padding:1px; }
      .agenda-day[data-events=true]:not([aria-pressed=true]) { background:#eee3ff; font-weight:700; }
      .agenda-day small { font-size:.65rem; }
      .agenda-results { list-style:none; padding:0; display:grid; gap:12px; }
      .agenda-results[data-cards=true] { grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr)); }
      .agenda-results li { border:1px solid #ded3ed; border-radius:16px; overflow:hidden; background:white; color:#241334; }
      .agenda-results img, .agenda-card-art { width:100%; aspect-ratio:16/9; object-fit:cover; display:block; }
      .agenda-card-art { display:grid; place-items:center; background:linear-gradient(145deg,#2b114e,#6a2cb8); color:white; }
      .agenda-card-art svg { width:46px; height:46px; opacity:.85; }
    `}</style>
    <div className="agenda-switch" role="group" aria-label="Visualização da agenda">
      {modes.map(option => <button key={option} type="button" aria-pressed={mode === option} onClick={() => setMode(option)}>{option}</button>)}
    </div>
    {mode === 'Mês' && <>
      <div className="agenda-month">
        <button type="button" aria-label="Mês anterior" disabled={shift(-1) < today.slice(0, 7)} onClick={() => { setMonth(shift(-1)); setDay(null) }}>‹</button>
        <strong aria-live="polite">{monthLabel.format(first)}</strong>
        <button type="button" aria-label="Próximo mês" disabled={shift(1) > end.slice(0, 7)} onClick={() => { setMonth(shift(1)); setDay(null) }}>›</button>
      </div>
      <div className="agenda-month-grid">
        {weekdays.map(label => <small key={label}>{label}</small>)}
        {Array.from({ length: first.getUTCDay() }, (_, index) => <span key={index} aria-hidden="true" />)}
        {Array.from({ length: Number(last.slice(-2)) }, (_, index) => {
          const date = new Date(Date.UTC(year, number - 1, index + 1))
          const key = keyOf(date)
          const count = events.filter(event => event.start <= key && event.end >= key).length
          return <button key={key} type="button" className="agenda-day" data-events={count > 0}
            aria-label={dateLabel.format(date) + ' · ' + count + (count === 1 ? ' evento' : ' eventos')}
            aria-pressed={day === key} aria-current={today === key ? 'date' : undefined}
            disabled={key < today || key > end} onClick={() => setDay(day === key ? null : key)}>
            {index + 1}{count > 0 && <small aria-hidden="true">{count} •</small>}
          </button>
        })}
      </div>
      <h2>{day ? dateLabel.format(new Date(day + 'T00:00:00Z')) : 'Eventos do mês'}</h2>
    </>}
    {visible.length ? <ul className="agenda-results" data-cards={mode === 'Cards'}>
      {visible.map(event => <li key={event.id}>
        {mode === 'Cards' && (event.banner
          ? <img src={event.banner} alt="" loading="lazy" />
          : <div className="agenda-card-art" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 10h18m-13 5h3m2 0h3"/></svg></div>)}
        {event.content}
      </li>)}
    </ul> : <p role="status">Nenhum evento confirmado {day && mode === 'Mês' ? 'neste dia' : 'neste período'}.</p>}
  </div>
}
