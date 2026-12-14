import {test,expect} from '@playwright/test'
import {mockAcervo,ownerId,backendUrl} from './helpers/acervo'

test('A primeira miniatura confirmada entra uma vez no acervo privado',async({page})=>{
 const state=await mockAcervo(page,{emptyItems:true,emptyCollections:true})
 await page.addInitScript(owner=>{
  if(location.pathname==='/cadastrar'&&!sessionStorage.getItem('seeded')){
   sessionStorage.setItem('seeded','yes')
   sessionStorage.setItem('coollects:first-mini',JSON.stringify({
    owner,created:Date.now(),id:crypto.randomUUID(),name:'Mustang',brand:'Hot Wheels',
    photo:'data:image/jpeg;base64,/9j/'
   }))
  }
 },ownerId)
 await page.goto('/cadastrar?primeira=1')
 await expect.poll(()=>state.items.map(i=>i.name)).toEqual(['Mustang'])
 expect(state.items[0].is_public).toBe(false)
 expect(state.links).toHaveLength(0)
 await expect(page).toHaveURL(/\/item\//)
 await page.goto('/cadastrar?primeira=1')
 await expect(page.getByText(/Foto indisponível nesta aba/)).toBeVisible()
 expect(state.items).toHaveLength(1)
})

test('Busca por modelo respeita o vínculo público e ranking ignora zeros',async({page})=>{
 await mockAcervo(page)
 await page.route(backendUrl+'/rest/v1/items?*',route=>{
  const params=new URL(route.request().url()).searchParams
  const ok=params.get('collection_items.collections.is_public')==='eq.true'&&params.get('or')?.includes('Mustang')
  return route.fulfill({json:ok?[{id:'ford',name:'Mustang GT',brand:'Hot Wheels'}]:[]})
 })
 await page.route(backendUrl+'/rest/v1/rpc/get_community_rankings',route=>route.fulfill({json:[{score:0}]}))
 await page.goto('/explorar')
 await page.getByLabel('Buscar colecionadores e coleções').fill('Mustang')
 await expect(page.getByRole('link',{name:/Mustang GT/})).toHaveAttribute('href','/item/ford')
 await page.getByRole('link',{name:'Rankings'}).click()
 await expect(page.getByText('Este ranking ainda está começando.')).toBeVisible()
})

test('Foto com leitura indisponível permite revisão e mantém história até o cadastro',async({page})=>{
 await page.route('https://cdn.jsdelivr.net/**',route=>route.abort())
 await page.goto('/')
 await page.locator('.first-mini input[type=file]').setInputFiles('public/brand/coollects.png')
 await expect(page.getByRole("textbox",{name:"Miniatura"})).toBeVisible({timeout:15000})
 await page.getByRole('textbox',{name:'Miniatura'}).fill('Datsun 510')
 await page.getByLabel('Como ela chegou').fill('Presente de família')
 await page.getByRole('button',{name:'Continuar para o cadastro'}).click()
 await expect(page.getByRole('button',{name:'Criar conta e salvar miniatura'})).toBeVisible()
 expect(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('coollects:first-mini')||'{}').story)).toBe('Presente de família')
})
