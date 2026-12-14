import { describe, expect, it } from 'vitest'
import type { ItemRow } from '../lib/catalog'
import { findSmartCollection, getSmartCollections, normalizeSmartCollectionValue } from '../lib/smart-collections'
function item(id: string, overrides: Partial<ItemRow> = {}): ItemRow {
  return { id, owner_id: 'owner-a', name: 'Miniatura ' + id, brand: 'Hot Wheels', category: 'Miniaturas', notes: '', photo_path: null, details: {}, created_at: '2026-12-01T00:00:00.000Z', ...overrides }
}
describe('Coleções inteligentes', () => {
  it('agrupa montadora, fabricante e escala, mantendo série fora das coleções automáticas', () => {
    const groups = getSmartCollections([
      item('1', { details: { manufacturer: 'Porsche', scale: '1:64', series: 'Car Culture' } }),
      item('2', { details: { manufacturer: 'Porsche', scale: '1:64', series: 'Car Culture' } }),
      item('3', { brand: 'Maisto', details: { manufacturer: 'Honda', scale: '1:18' } }),
      item('4', { brand: 'Maisto', details: { manufacturer: 'Honda', scale: '1:18' } }),
    ])
    expect(groups.map(group => group.id)).toContain('manufacturer:porsche')
    expect(groups.map(group => group.id)).toContain('brand:hot wheels')
    expect(groups.map(group => group.id)).toContain('brand:maisto')
    expect(groups.map(group => group.id)).toContain('scale:1:64')
    expect(groups.map(group => group.id)).not.toContain('series:car culture')
    expect(groups.find(group => group.id === 'manufacturer:porsche')?.count).toBe(2)
  })
  it('exige dois itens distintos', () => expect(getSmartCollections([item('1', { details: { manufacturer: 'Nissan' } }), item('1', { details: { manufacturer: 'Nissan' } })])).toEqual([]))
  it('ignora valores vazios e outras categorias', () => {
    expect(getSmartCollections([item('1', { brand: '', details: { manufacturer: ' ' } }), item('2', { brand: '', details: { manufacturer: '—' } }), item('3', { brand: '', category: 'Discos', details: { manufacturer: 'Porsche' } }), item('4', { brand: '', category: 'Discos', details: { manufacturer: 'Porsche' } })])).toEqual([])
  })
  it('normaliza espaços e aliases explícitos, sem fuzzy matching', () => {
    expect(normalizeSmartCollectionValue('brand', ' HOTWHEELS ')).toEqual({ key: 'hot wheels', label: 'Hot Wheels' })
    expect(normalizeSmartCollectionValue('brand', 'Hotweels')).toEqual({ key: 'hot wheels', label: 'Hot Wheels' })
    expect(normalizeSmartCollectionValue('manufacturer', 'Porsche ')?.key).toBe('porsche')
    expect(normalizeSmartCollectionValue('manufacturer', 'Porshe')?.label).toBe('Porshe')
  })
  it('resolve grupo pela chave usada na URL', () => {
    const items = [item('1', { details: { manufacturer: 'Toyota' } }), item('2', { details: { manufacturer: 'Toyota' } })]
    expect(findSmartCollection(items, 'manufacturer:toyota')?.itemIds).toEqual(['1', '2'])
    expect(findSmartCollection(items, 'manufacturer:missing')).toBeNull()
  })
})
