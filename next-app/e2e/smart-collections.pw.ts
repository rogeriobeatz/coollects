import { test, expect } from '@playwright/test'
import { mockAcervo, item, collectionId } from './helpers/acervo'

test('Coleções automáticas usam os mesmos cartões e a mesma estante das coleções manuais', async ({ page }) => {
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
  const autoGroups = [
    { id: '00000000-0000-4000-8000-000000000011', name: 'Porsche', field: 'manufacturer', key: 'manufacturer:porsche', members: [item.id, secondId] },
    { id: '00000000-0000-4000-8000-000000000012', name: 'Hot Wheels', field: 'brand', key: 'brand:hot wheels', members: [item.id, secondId] },
    { id: '00000000-0000-4000-8000-000000000013', name: '1:64', field: 'scale', key: 'scale:1:64', members: [item.id, secondId, thirdId] },
    { id: '00000000-0000-4000-8000-000000000014', name: 'Car Culture', field: 'series', key: 'series:car culture', members: [item.id, secondId] },
  ] as const
  for (const group of autoGroups) {
    state.collections.push({
      ...state.collections[0], id: group.id, name: group.name, is_automatic: true,
      smart_field: group.field, smart_key: group.key, smart_value: group.name,
    })
    state.links.push(...group.members.map(item_id => ({ collection_id: group.id, item_id })))
  }

  await page.goto('/colecoes')
  await expect(page.getByRole('heading', { name: /Organizado automaticamente/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Porsche' })).toBeVisible()
  await expect(page.locator('.collection-shelf .collection-card-shell')).toHaveCount(5)

  await page.getByRole('link', { name: 'Porsche' }).click()
  await expect(page).toHaveURL(new RegExp('/colecao/' + autoGroups[0].id))
  await expect(page.locator('.collection-auto-explainer')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Adicionar itens' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Editar coleção' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Excluir coleção' })).toHaveCount(0)
  const visibility = page.getByRole('switch', { name: 'Coleção pública' })
  await expect(visibility).toHaveAttribute('aria-checked', 'true')
  await visibility.click()
  await expect(visibility).toHaveAttribute('aria-checked', 'false')
})
