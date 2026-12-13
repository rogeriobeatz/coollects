import { test, expect } from '@playwright/test'
import { mockAcervo, item, itemId, collectionId } from './helpers/acervo'

test('Coleção inteligente abre o acervo filtrado pelo atributo correto', async ({ page }) => {
  const state = await mockAcervo(page)
  const secondId = '00000000-0000-4000-8000-000000000004'
  const thirdId = '00000000-0000-4000-8000-000000000005'

  state.items[0] = {
    ...state.items[0],
    name: 'Porsche 911 Carrera',
    brand: 'Hot Wheels',
    details: { manufacturer: 'Porsche', scale: '1:64', series: 'Car Culture' },
  }
  state.items.push(
    {
      ...item,
      id: secondId,
      name: 'Porsche 911 GT3',
      brand: 'Hot wheels',
      details: { manufacturer: 'Porsche', scale: '1:64', series: 'Car Culture' },
    },
    {
      ...item,
      id: thirdId,
      name: 'Ford Mustang',
      brand: 'Matchbox',
      details: { manufacturer: 'Ford', scale: '1:64' },
    },
  )
  state.links.push(
    { collection_id: collectionId, item_id: secondId },
    { collection_id: collectionId, item_id: thirdId },
  )

  await page.goto('/colecoes')
  await expect(page.getByRole('heading', { name: /Organizado automaticamente/ })).toBeVisible()

  const porscheGroup = page.getByRole('link', { name: 'Porsche, 2 itens. Ver miniaturas.' })
  await expect(porscheGroup).toBeVisible()
  await expect(porscheGroup).toContainText('Montadora')
  await porscheGroup.click()

  await expect(page).toHaveURL(/grupo=manufacturer%3Aporsche/)
  await expect(page.locator('.smart-filter-notice')).toContainText('Montadora · Porsche')
  await expect(page.getByText('Porsche 911 Carrera', { exact: true })).toBeVisible()
  await expect(page.getByText('Porsche 911 GT3', { exact: true })).toBeVisible()
  await expect(page.getByText('Ford Mustang', { exact: true })).toHaveCount(0)
})
