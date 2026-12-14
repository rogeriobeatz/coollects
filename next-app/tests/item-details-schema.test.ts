import {describe,it,expect} from 'vitest'
import {collectibleDetailsSchema} from '../lib/item-details-schema'

describe('collectible details validation',()=>{
 it('normalizes absent and null text fields',()=>{
  const result=collectibleDetailsSchema.parse({manufacturer:null,series:'Compact Kings',scale:undefined,year:null})
  expect(result.manufacturer).toBe('')
  expect(result.series).toBe('Compact Kings')
  expect(result.scale).toBe('')
  expect(result.year).toBe(null)
 })
 it('accepts valid year and bounded detail values',()=>{
  const result=collectibleDetailsSchema.parse({manufacturer:'Honda',seriesNumber:'4/10',year:2020,condition:'Lacrado'})
  expect(result.manufacturer).toBe('Honda')
  expect(result.year).toBe(2020)
 })
 it('rejects out-of-range years and overlong values',()=>{
  expect(collectibleDetailsSchema.safeParse({year:1800}).success).toBe(false)
  expect(collectibleDetailsSchema.safeParse({manufacturer:'x'.repeat(81)}).success).toBe(false)
 })
})
