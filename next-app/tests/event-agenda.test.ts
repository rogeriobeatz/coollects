import { describe, it, expect } from 'vitest'
import { addDays, localToday, eventColor, eventDateLabel, isLong, marksDay, matchSearch, monthInfo, overlaps, previewEvents, weekendRange, type AgendaEvent } from '../lib/event-agenda'

const event = (id: string, start: string, end = start): AgendaEvent => ({ id, start, end, title: 'Encontro em São José', category: 'automotivo', city: 'Curitiba', venue: null, address: null, startsAt: null, description: null, banner: null, price: null, source: 'https://example.com', ticket: null, organizer: null })
const exhibition = event('exhibition', '2026-12-17', '2027-03-14')
const meeting = event('meeting', '2026-12-18', '2026-12-20')

describe('Agenda de eventos', () => {
  it('uses the Curitiba date and advances across month boundaries', () => {
    expect(localToday(new Date('2026-12-18T01:30:00Z'))).toBe('2026-12-17')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
  it('does not fill all the days of a three-month exhibition by default', () => {
    expect(isLong(exhibition)).toBe(true)
    expect(marksDay(exhibition, '2026-12-17')).toBe(true)
    expect(marksDay(exhibition, '2026-12-19')).toBe(false)
    expect(marksDay(exhibition, '2026-12-19', true)).toBe(true)
    expect(marksDay(exhibition, '2027-03-14')).toBe(true)
    expect(overlaps(exhibition, '2027-02-01')).toBe(true)
    expect(eventDateLabel(exhibition, '2026-12-19')).toMatch(/^Até/)
  })
  it('marks every day of short meetings and ignores days outside the range', () => {
    expect(isLong(meeting)).toBe(false)
    expect(['2026-12-18','2026-12-19','2026-12-20'].every(d => marksDay(meeting, d))).toBe(true)
    expect(marksDay(meeting,'2026-12-21')).toBe(false)
  })
  it('uses a stable event color and accent-insensitive search', () => {
    expect(eventColor(meeting.id)).toBe(eventColor(meeting.id))
    expect(eventColor(meeting.id)).not.toBe(eventColor(exhibition.id))
    expect(matchSearch(meeting, 'sao jose')).toBe(true)
  })
  it('keeps weekend events ahead of one long event in Explore', () => {
    const next = event('next','2026-12-19')
    expect(previewEvents([exhibition, next, meeting], '2026-12-17').map(x=>x.id)).toEqual(['meeting','next','exhibition'])
  })
  it('handles Friday-Sunday and year-boundary month navigation', () => {
    expect(weekendRange('2026-12-17')).toEqual(['2026-12-18','2026-12-20'])
    expect(weekendRange('2026-12-20')).toEqual(['2026-12-18','2026-12-20'])
    expect(monthInfo('2026-12')).toMatchObject({offset:2,days:31,next:'2027-01',previous:'2026-11'})
  })
})
