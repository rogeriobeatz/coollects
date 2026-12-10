import type { ItemRow } from './catalog'
import { itemValue } from './item-presentation'

export type ParsedSeriesNumber = {
  position: number
  total: number
}

export type SeriesSlot = {
  position: number
  items: ItemRow[]
}

export type SeriesGroup = {
  key: string
  brand: string
  year: string | null
  name: string
  items: ItemRow[]
  totalSlots: number | null
  ownedPositions: number
  slots: SeriesSlot[]
  unnumbered: ItemRow[]
  inconsistentDenominators: boolean
}

const MAX_SERIES_SLOTS = 250

export function normalizeSeriesValue(value: unknown): string {
  return itemValue(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/\s+/g, ' ')
    .trim()
}

export function seriesGroupKey(brandValue: unknown, yearValue: unknown, seriesValue: unknown): string {
  const brand = normalizeSeriesValue(brandValue)
  const year = normalizeSeriesValue(yearValue)
  const series = normalizeSeriesValue(seriesValue)
  if (!brand || !series) return ''
  return JSON.stringify([brand, year, series])
}

export function parseSeriesNumber(value: unknown): ParsedSeriesNumber | null {
  const match = /^(\d{1,3})\s*\/\s*(\d{1,3})$/.exec(String(value ?? '').trim())
  if (!match) return null

  const position = Number(match[1])
  const total = Number(match[2])
  if (!Number.isInteger(position) || !Number.isInteger(total)) return null
  if (position < 1 || total < 1 || position > total || total > MAX_SERIES_SLOTS) return null

  return { position, total }
}

export function buildSeriesHref(brandValue: unknown, yearValue: unknown, seriesValue: unknown): string | null {
  const brand = itemValue(brandValue)
  const series = itemValue(seriesValue)
  if (!brand || !series) return null

  const params = new URLSearchParams({ brand, series })
  const year = itemValue(yearValue)
  if (year) params.set('year', year)
  return '/series?' + params.toString()
}

export function groupMiniatureSeries(items: readonly ItemRow[]): SeriesGroup[] {
  const grouped = new Map<string, {
    key: string
    brand: string
    year: string | null
    name: string
    items: ItemRow[]
  }>()

  for (const item of items) {
    if (item.category !== 'Miniaturas') continue

    const brand = itemValue(item.brand)
    const name = itemValue(item.details?.series)
    const cardYear = itemValue(item.details?.year)
    const year = cardYear || null
    const key = seriesGroupKey(brand, year, name)
    if (!key) continue

    const current = grouped.get(key)
    if (current) current.items.push(item)
    else grouped.set(key, { key, brand, year, name, items: [item] })
  }

  return [...grouped.values()].map(group => {
    const numbered = group.items.flatMap(item => {
      const parsed = parseSeriesNumber(item.details?.seriesNumber)
      return parsed ? [{ item, parsed }] : []
    })
    const denominators = new Set(numbered.map(entry => entry.parsed.total))
    const inconsistentDenominators = denominators.size > 1
    const totalSlots = denominators.size === 1 && !inconsistentDenominators
      ? [...denominators][0]
      : null

    const slots: SeriesSlot[] = totalSlots === null
      ? []
      : Array.from({ length: totalSlots }, (_, index) => ({
          position: index + 1,
          items: numbered
            .filter(entry => entry.parsed.total === totalSlots && entry.parsed.position === index + 1)
            .map(entry => entry.item),
        }))

    const unnumbered = totalSlots === null
      ? group.items
      : group.items.filter(item => {
          const parsed = parseSeriesNumber(item.details?.seriesNumber)
          return !parsed || parsed.total !== totalSlots
        })

    return {
      ...group,
      totalSlots,
      ownedPositions: slots.filter(slot => slot.items.length > 0).length,
      slots,
      unnumbered,
      inconsistentDenominators,
    }
  }).sort((a, b) =>
    a.brand.localeCompare(b.brand, 'pt-BR') ||
    (b.year || '').localeCompare(a.year || '', 'pt-BR', { numeric: true }) ||
    a.name.localeCompare(b.name, 'pt-BR')
  )
}
