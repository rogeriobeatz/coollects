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
  expect(route.request().postDataJSON()).toEqual({itemId})
  await route.fulfill({path:resolve('e2e/fixtures/image2.jpg'),contentType:'image/jpeg'})
 })
 await page.goto('/item/'+itemId)
 await page.getByRole('button',{name:'Criar papel de parede'}).click()
 const studio = page.getByRole('dialog',{name:'Criar papel de parede'})
 await expect(studio.getByRole('img',{name:/Foto de referência/})).toBeVisible()
 await studio.getByRole('button',{name:'Gerar com IA'}).click()
 await expect(studio.getByRole('img',{name:/Papel de parede gerado/})).toBeVisible()
 await studio.getByRole('checkbox',{name:'Simular relógio'}).uncheck()
 await expect(studio.getByText('09:41')).toHaveCount(0)
 const downloadPromise = page.waitForEvent('download')
 await studio.getByRole('link',{name:'Salvar papel de parede'}).click()
 expect((await downloadPromise).suggestedFilename()).toBe('coollects-wallpaper.jpg')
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
