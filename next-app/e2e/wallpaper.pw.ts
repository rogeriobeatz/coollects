import {expect, test} from '@playwright/test'
import {resolve} from 'node:path'
import {itemId, mockAcervo, ownerId} from './helpers/acervo'

test('Solicita uma arte por IA e salva o resultado', async ({page}) => {
 await page.setViewportSize({width:390,height:844})
 const state = await mockAcervo(page)
 state.items[0].photo_path = ownerId+'/mini.jpg'
 await page.route('**/api/wallpaper', async route => {
  if (route.request().method()==='GET') return route.fulfill({json:{enabled:true}})
  expect(route.request().method()).toBe('POST')
  const body = route.request().postDataJSON()
  if(body.action==='generate'){
   expect(body).toEqual({itemId,action:'generate',model:'gpt'})
   return route.fulfill({status:202,json:{status:'pending',token:'signed-example'}})
  }
  expect(body).toEqual({itemId,action:'status',token:'signed-example'})
  await route.fulfill({path:resolve('e2e/fixtures/image2.jpg'),contentType:'image/jpeg'})
 })
 await page.goto('/item/'+itemId)
 await page.getByRole('button',{name:'Criar papel de parede'}).click()
 const studio = page.getByRole('dialog',{name:'Criar papel de parede'})
 await expect(studio.getByRole('img',{name:/Foto de referência/})).toBeVisible()
 await expect(studio.getByRole('combobox').locator('option')).toHaveCount(4)
 await studio.getByRole('combobox').selectOption('gpt')
 await studio.getByRole('button',{name:'Gerar com IA'}).click()
 await studio.getByRole('button',{name:'Consultar resposta'}).click()
 await expect(studio.getByRole('img',{name:/Papel de parede gerado/})).toBeVisible()
 await studio.getByRole('checkbox',{name:'Simular relógio'}).uncheck()
 await expect(studio.getByText('09:41')).toHaveCount(0)
 await page.evaluate(()=>{
  Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true})
  Object.defineProperty(navigator,'share',{configurable:true,value:async ({files}:{files:File[]})=>{
   document.body.dataset.sharedImage = files[0]?.type
  }})
 })
 await studio.getByRole('button',{name:'Salvar imagem'}).click()
 await expect(page.locator('body')).toHaveAttribute('data-shared-image','image/jpeg')
 await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false}))
 await studio.getByRole('button',{name:'Salvar imagem'}).click()
 await expect(studio.getByRole('status')).toContainText('toque e segure')
 await expect(studio.getByRole('link',{name:'Abrir imagem original'})).toHaveAttribute('href',/^blob:/)
})

test('O estúdio não aparece quando a conta está fora da beta', async ({page}) => {
 const state = await mockAcervo(page)
 state.items[0].photo_path = ownerId+'/mini.jpg'
 await page.route('**/api/wallpaper', route => route.fulfill({json:{enabled:false}}))
 const check = page.waitForResponse(response=>response.url().endsWith('/api/wallpaper'))
 await page.goto('/item/'+itemId)
 await check
 await expect(page.getByRole('button',{name:'Criar papel de parede'})).toHaveCount(0)
})
