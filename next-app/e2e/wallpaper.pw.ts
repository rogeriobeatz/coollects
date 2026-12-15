import {expect,test} from '@playwright/test'
import {resolve} from 'node:path'
import {itemId,mockAcervo,ownerId} from './helpers/acervo'

test('Escolhe direção, acompanha a fila e abre o wallpaper salvo',async({page})=>{
 const state=await mockAcervo(page)
 state.items[0].photo_path=ownerId+'/mini.jpg'
 let started=false
 const startedAt=new Date(Date.now()-25000).toISOString()
 await page.route('**/poster-fixture.jpg',route=>route.fulfill({path:resolve('e2e/fixtures/image2.jpg'),contentType:'image/jpeg'}))
 await page.route('**/api/wallpaper*',route=>{
  const url=new URL(route.request().url())
  if(url.pathname!=='/api/wallpaper')return route.fallback()
  if(route.request().method()==='POST'){
   expect(route.request().postDataJSON()).toEqual({itemId,style:'retro',tone:'dark'})
   started=true
   return route.fulfill({status:202,json:{accepted:true}})
  }
  const ready=started&&url.searchParams.has('item')&&url.searchParams.has('refresh')
  return route.fulfill({json:{enabled:true,job:!started?null:{
   id:'job-test',itemId,state:ready?'ready':'pending',startedAt,
   ...(ready?{completedAt:new Date().toISOString(),image:'/poster-fixture.jpg'}:{})
  }}})
 })
 await page.goto('/item/'+itemId)
 await page.getByRole('button',{name:'Estúdio de wallpaper'}).click()
 const dialog=page.getByRole('dialog',{name:'Criar papel de parede'})
 await dialog.getByRole('button',{name:'Retrô'}).click()
 await dialog.getByRole('button',{name:'Escuro'}).click()
 await dialog.getByRole('button',{name:'Gerar wallpaper grátis'}).click()
 await expect(dialog.getByText(/designers interplanetários/)).toBeVisible()
 await dialog.getByRole('button',{name:'Consultar agora'}).click()
 await expect(dialog.getByRole('img',{name:/Wallpaper de/})).toBeVisible()
 await expect(dialog.getByText(/Wallpaper salvo no item/)).toBeVisible()
 await expect(dialog.getByRole('button',{name:'Gerar wallpaper grátis'})).toHaveCount(0)
})
