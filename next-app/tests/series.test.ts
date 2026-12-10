import {describe,expect,it} from 'vitest'
import type {ItemRow} from '../lib/catalog'
import {groupMiniatureSeries,parseSeriesNumber} from '../lib/series'

function miniature(id:string,options:{
 brand?:string
 year?:string|number|null
 series?:string
 seriesNumber?:string|null
 manufacturer?:string
}={}):ItemRow{
 return {
  id,owner_id:'owner',name:'Miniatura '+id,brand:options.brand||'Hot Wheels',category:'Miniaturas',notes:'',photo_path:null,
  details:{
   year:options.year===undefined?2025:options.year,
   series:options.series===undefined?'HW Dirt':options.series,
   seriesNumber:options.seriesNumber===undefined?'1/10':options.seriesNumber,
   manufacturer:options.manufacturer===undefined?'Porsche':options.manufacturer
  },
  created_at:'2026-01-01T00:00:00Z'
 }
}

describe('Séries derivadas do acervo',()=>{
 it('separa edições com o mesmo nome em anos diferentes',()=>{
  const groups=groupMiniatureSeries([
   miniature('a',{year:2025,seriesNumber:'1/10'}),
   miniature('b',{year:2025,seriesNumber:'3/10',manufacturer:'Honda'}),
   miniature('c',{year:2026,seriesNumber:'2/8'})
  ])
  expect(groups).toHaveLength(2)
  expect(groups.find(group=>group.year==='2025')?.totalSlots).toBe(10)
  expect(groups.find(group=>group.year==='2026')?.totalSlots).toBe(8)
 })

 it('usa a marca da miniatura, não a montadora do veículo, na identidade da série',()=>{
  const groups=groupMiniatureSeries([
   miniature('porsche',{manufacturer:'Porsche',seriesNumber:'1/10'}),
   miniature('honda',{manufacturer:'Honda',seriesNumber:'2/10'})
  ])
  expect(groups).toHaveLength(1)
  expect(groups[0].items).toHaveLength(2)
  expect(groups[0].ownedPositions).toBe(2)
 })

 it('cria espaços vazios somente quando todos os denominadores são consistentes',()=>{
  const consistent=groupMiniatureSeries([miniature('a',{seriesNumber:'2/10'})])[0]
  expect(consistent.slots).toHaveLength(10)
  expect(consistent.slots.filter(slot=>slot.items.length===0)).toHaveLength(9)

  const inconsistent=groupMiniatureSeries([
   miniature('a',{seriesNumber:'2/10'}),
   miniature('b',{seriesNumber:'3/12'})
  ])[0]
  expect(inconsistent.totalSlots).toBeNull()
  expect(inconsistent.slots).toHaveLength(0)
  expect(inconsistent.inconsistentDenominators).toBe(true)
  expect(inconsistent.unnumbered).toHaveLength(2)
 })

 it('preserva duplicatas na mesma posição, sem sobrescrever itens',()=>{
  const group=groupMiniatureSeries([
   miniature('a',{seriesNumber:'4/10'}),
   miniature('b',{seriesNumber:'4/10'})
  ])[0]
  expect(group.slots[3].items.map(item=>item.id)).toEqual(['a','b'])
  expect(group.ownedPositions).toBe(1)
 })

 it('rejeita numeração inválida ou fora de faixa',()=>{
  expect(parseSeriesNumber('4/10')).toEqual({position:4,total:10})
  expect(parseSeriesNumber('4 / 10')).toEqual({position:4,total:10})
  for(const value of ['0/10','11/10','1/0','1/251','4 de 10','-1/10',''])
   expect(parseSeriesNumber(value)).toBeNull()
 })
})
