import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {stageMini,bindMini,consumeMini,pendingMini} from '../lib/first-mini'
import {ranked,milestones} from '../lib/community-milestones'
import {conditionLabel} from '../lib/item-presentation'

beforeEach(()=>{
 const map=new Map<string,string>()
 vi.stubGlobal('sessionStorage',{getItem:(k:string)=>map.get(k),setItem:(k:string,v:string)=>map.set(k,v),removeItem:(k:string)=>map.delete(k)})
})
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers()})
it('restores a photo once and only for its intended account',()=>{
 stageMini('Mustang','Ford','data:image/jpeg;base64,/9j/')
 expect(consumeMini('other')).toBeNull()
 bindMini('new')
 bindMini('other')
 expect(consumeMini('other')).toBeNull()
 expect(consumeMini('new')?.file.type).toBe('image/jpeg')
 expect(consumeMini('new')).toBeNull()
})
it('expires the preview after 30 minutes',()=>{
 vi.useFakeTimers()
 stageMini('GT','','data:image/webp;base64,YQ==')
 vi.advanceTimersByTime(1800000)
 expect(pendingMini()).toBeNull()
})
it('excludes inactive participants and rewards small collections',()=>{
 expect(ranked([{score:1},{score:0},{score:-1}])).toEqual([{score:1}])
 expect(milestones(1,0,0)).toEqual(['Primeira peça pública'])
 expect(milestones(0,0,0)).toEqual([])
 expect(conditionLabel('new')).toBe('Novo')
 expect(conditionLabel('Com cartela')).toBe('Com cartela')
})
