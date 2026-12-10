import {test,expect} from '@playwright/test'
import {mockAcervo} from './helpers/acervo'

test('Cadastro rápido permite escolher e salvar a cor da coleção sem sair da ficha',async({page})=>{
 await page.setViewportSize({width:320,height:700})
 const state=await mockAcervo(page,{emptyCollections:true,emptyItems:true})
 await page.goto('/cadastrar')
 await page.getByRole('button',{name:'Criar coleção',exact:true}).click()

 const dialog=page.getByRole('dialog',{name:'Nova coleção'})
 await expect(dialog).toBeVisible()
 await dialog.getByLabel('Nome da coleção').fill('Garagem de teste')

 const coral=dialog.getByRole('button',{name:'Escolher cor #F15700'})
 await coral.click()
 await expect(coral).toHaveAttribute('aria-pressed','true')
 await expect(dialog.locator('.collection-preview')).toHaveCSS('--poster-accent','#F15700')

 await dialog.getByRole('button',{name:'Criar coleção',exact:true}).click()
 await expect.poll(()=>state.collections.length).toBe(1)
 expect(state.collections[0].color).toBe('#F15700')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
