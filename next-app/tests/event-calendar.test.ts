import { describe, it, expect } from 'vitest'
import {eventCalendarIcs,googleCalendarUrl,validVisit,reminderTimestamp,curitibaInput,reminderOptions,visitTimes,firstVisitDate,validDateKey} from '../lib/event-calendar'
import type {AgendaEvent} from '../lib/event-agenda'

const event:AgendaEvent={id:'4ac05bb2-dfa0-44c3-8815-89f4f04dedd4',title:'Exposição de miniaturas, edição; especial',description:'Linha 1\nBEGIN:VALARM\nLinha 2',category:'diecast',start:'2026-12-17',end:'2027-03-14',startsAt:'2026-12-17T13:00:00Z',endsAt:'2027-03-14T23:00:00Z',venue:'Shopping',address:'Rua A, 123',city:'Curitiba',banner:null,source:'https://example.com/evento',ticket:null,price:null,organizer:null}
const now=new Date('2026-12-16T10:00:00Z')
describe('Agenda pessoal do celular',()=>{
 it('uses exactly one selected day of a long event, not the entire exhibition',()=>{
  const ics=eventCalendarIcs(event,'2026-12-31',now)
  expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101')
  expect(ics).not.toContain('20270314')
  expect(new URL(googleCalendarUrl(event,'2026-12-31')).searchParams.get('dates')).toBe('20261231/20270101')
  expect(firstVisitDate(event,'2026-12-19')).toBe('2026-12-19')
 })
 it('keeps the official datetime, without fabricating an ending',()=>{
  const ics=eventCalendarIcs(event,'2026-12-17',now)
  expect(ics).toContain('DTSTART:20261217T130000Z')
  expect(ics).not.toContain('DTEND:')
  expect(visitTimes(event,'2026-12-18')).toEqual({start:null,end:null})
  expect(eventCalendarIcs({...event,endsAt:'2026-12-17T17:00:00Z'},'2026-12-17',now)).toContain('DTEND:20261217T170000Z')
 })
 it('escapes ICS fields and folds long Unicode text safely',()=>{
  const ics=eventCalendarIcs({...event,description:'á'.repeat(200)+'\nBEGIN:VALARM'},'2026-12-18',now)
  expect(ics).toContain('miniaturas\\, edição\\; especial')
  expect(ics).not.toContain('\r\nBEGIN:VALARM\r\n')
  expect(ics.split('\r\n').every(line=>new TextEncoder().encode(line).length<=75)).toBe(true)
 })
 it('rejects invalid dates and dates outside the visit range',()=>{
  expect(validDateKey('2026-02-30')).toBe(false)
  expect(validVisit(event,'2026-12-16','2026-12-17')).toBe(false)
  expect(validVisit(event,'2027-03-15','2026-12-17')).toBe(false)
  expect(validVisit(event,'2026-12-19','2026-12-17')).toBe(true)
 })
 it('schedules in Curitiba regardless of the client time zone',()=>{
  expect(reminderTimestamp('2026-12-18T09:30')).toBe('2026-12-18T12:30:00.000Z')
  expect(curitibaInput(new Date('2026-12-18T12:30:00Z'))).toBe('2026-12-18T09:30')
  expect(reminderTimestamp('2026-02-30T09:30')).toBe(null)
  expect(reminderTimestamp('2026-12-18T25:00')).toBe(null)
 })
 it('only suggests future reminders and keeps event start when known',()=>{
  expect(reminderOptions(event,'2026-12-17',now).find(o=>o.label==='1 hora antes')?.value).toBe('2026-12-17T09:00')
  expect(reminderOptions(event,'2026-12-17',new Date('2026-12-17T23:00:00Z'))).toEqual([])
 })
})
