import {expect, test} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {backendUrl, itemId, mockAcervo, ownerId} from './helpers/acervo'

test('Cria papel de parede vertical a partir da foto da miniatura', async ({page}) => {
 await page.setViewportSize({width: 390, height: 844})
 const state = await mockAcervo(page)
 state.items[0].photo_path = ownerId+'/mini.jpg'
 state.items[0].details = {color: 'vermelho'}
 await page.route(backendUrl+'/storage/v1/object/sign/coollects-items/**', async route => {
  if (route.request().method() !== 'GET') return route.fallback()
  await route.fulfill({
   headers: {'access-control-allow-origin': '*'},
   contentType: 'image/svg+xml',
   body: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"><rect width="480" height="320" fill="white"/><path d="M80 200h320v-58H290l-32-42H158l-38 42H80z" fill="red"/><circle cx="160" cy="200" r="27"/><circle cx="330" cy="200" r="27"/></svg>'
  })
 })
 await page.goto('/item/'+itemId)
 await page.getByRole('button', {name: 'Criar papel de parede'}).click()
 const studio = page.getByRole('dialog', {name: 'Criar papel de parede'})
 await expect(studio.getByRole('checkbox', {name: 'Recortar fundo'})).toBeChecked()
 await studio.getByRole('button', {name: 'Minimalista'}).click()
 await expect(studio.getByRole('button', {name: 'Minimalista'})).toHaveAttribute('aria-pressed', 'true')
 await studio.getByRole('slider').press('ArrowRight')
 await studio.getByRole('checkbox', {name: 'Simular relógio'}).uncheck()
 await expect(studio.getByText('09:41')).toHaveCount(0)
 const downloadPromise = page.waitForEvent('download')
 await studio.getByRole('button', {name: 'Salvar JPG'}).click()
 const download = await downloadPromise
 expect(download.suggestedFilename()).toBe('coollects-minimal.jpg')
 const image = await readFile((await download.path())!)
 expect(image.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]))
 const size = await page.evaluate(async encoded => {
  const blob = await (await fetch('data:image/jpeg;base64,' + encoded)).blob()
  const bitmap = await createImageBitmap(blob)
  const dimensions = [bitmap.width, bitmap.height]
  bitmap.close()
  return dimensions
 }, image.toString('base64'))
 expect(size).toEqual([1440, 2560])
})
