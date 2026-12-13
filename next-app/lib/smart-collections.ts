import type { ItemRow } from './catalog'

export type SmartCollectionItem = Pick<ItemRow, 'id' | 'name' | 'brand' | 'category' | 'details'>
export type SmartCollectionField = 'manufacturer' | 'brand' | 'scale' | 'series'
export type SmartCollection = {
  id: string; field: SmartCollectionField; fieldLabel: string; value: string
  normalizedValue: string; count: number; itemIds: string[]; itemNames: string[]
}
const CONFIG: Record<SmartCollectionField, { label: string; order: number }> = {
  manufacturer: { label: 'Montadora', order: 0 },
  brand: { label: 'Fabricante da miniatura', order: 1 },
  scale: { label: 'Escala', order: 2 },
  series: { label: 'Série', order: 3 },
}
const BRAND_ALIASES: Record<string, string> = {
  'hot wheels': 'Hot Wheels', hotwheels: 'Hot Wheels', hotweels: 'Hot Wheels', 'hot weels': 'Hot Wheels',
}
const EMPTY = new Set(['-', '—', 'n/a', 'na', 'não informado', 'desconhecido', 'unknown'])
function valueOf(item: SmartCollectionItem, field: SmartCollectionField): string {
  if (field === 'brand') return item.brand || ''
  const value = item.details?.[field]
  return value === null || value === undefined ? '' : String(value)
}
export function normalizeSmartCollectionValue(field: SmartCollectionField, raw: unknown): { key: string; label: string } | null {
  if (raw === null || raw === undefined) return null
  const trimmed = String(raw).normalize('NFKC').trim().replace(/\s+/g, ' ')
  if (!trimmed || EMPTY.has(trimmed.toLocaleLowerCase('pt-BR'))) return null
  const lower = trimmed.toLocaleLowerCase('pt-BR')
  const label = field === 'brand' ? BRAND_ALIASES[lower] || trimmed : trimmed
  return { key: label.normalize('NFKC').toLocaleLowerCase('pt-BR'), label }
}
/** Input must already be scoped to the authenticated owner's records. */
export function getSmartCollections(items: SmartCollectionItem[]): SmartCollection[] {
  const unique = [...new Map(items.map(item => [item.id, item])).values()]
  const buckets = new Map<string, { field: SmartCollectionField; value: string; normalizedValue: string; items: SmartCollectionItem[] }>()
  for (const item of unique) {
    if (item.category !== 'Miniaturas') continue
    for (const field of Object.keys(CONFIG) as SmartCollectionField[]) {
      const normalized = normalizeSmartCollectionValue(field, valueOf(item, field))
      if (!normalized) continue
      const id = field + ':' + normalized.key
      const bucket = buckets.get(id) || { field, value: normalized.label, normalizedValue: normalized.key, items: [] }
      bucket.items.push(item)
      buckets.set(id, bucket)
    }
  }
  return [...buckets.entries()]
    .filter(([, bucket]) => bucket.items.length >= 2)
    .map(([id, bucket]) => ({
      id, field: bucket.field, fieldLabel: CONFIG[bucket.field].label, value: bucket.value,
      normalizedValue: bucket.normalizedValue, count: bucket.items.length,
      itemIds: bucket.items.map(item => item.id), itemNames: bucket.items.slice(0, 2).map(item => item.name),
    }))
    .sort((a, b) => CONFIG[a.field].order - CONFIG[b.field].order || b.count - a.count || a.value.localeCompare(b.value, 'pt-BR', { sensitivity: 'base' }))
}
export function findSmartCollection(items: SmartCollectionItem[], id: string | null): SmartCollection | null {
  return id ? getSmartCollections(items).find(group => group.id === id) || null : null
}
