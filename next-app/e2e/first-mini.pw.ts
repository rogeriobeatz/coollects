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
 await page.goto('/explorar#busca')
 await page.getByLabel('Buscar colecionadores e coleções').fill('Mustang')
 await expect(page.getByRole('link',{name:/Mustang GT/})).toHaveAttribute('href','/item/ford')
 await page.getByRole('link',{name:'Rankings'}).click()
 await expect(page.getByText('Este ranking ainda está começando.')).toBeVisible()
})

test('Foto com leitura indisponível permite revisão e mantém história até o cadastro',async({page})=>{
 await page.route('https://cdn.jsdelivr.net/**',route=>route.abort())
 await page.goto('/')
 await page.getByRole('link',{name:'Começar minha coleção'}).click()
 await page.locator('.first-mini input[type=file]').setInputFiles('public/brand/coollects.png')
 await expect(page.getByRole("textbox",{name:"Miniatura"})).toBeVisible({timeout:15000})
 await page.getByRole('textbox',{name:'Miniatura'}).fill('Datsun 510')
 await page.getByLabel('Como ela chegou').fill('Presente de família')
 await page.getByRole('button',{name:'Continuar para o cadastro'}).click()
 await expect(page.getByRole('button',{name:'Criar conta e salvar miniatura'})).toBeVisible()
 expect(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('coollects:first-mini')||'{}').story)).toBe('Presente de família')
})

test('Explorar prioriza rankings e a busca mantém os tipos de coleção',async({page})=>{
 await page.setViewportSize({width:320,height:740})
 const state=await mockAcervo(page)
 const rows=[2,1,3].map(position=>({position,subject_type:'user',subject_id:crypto.randomUUID(),category:'top_collectors',score:12-position,display_name:'Pessoa '+position}))
 await page.route(backendUrl+'/rest/v1/rpc/get_community_rankings',r=>r.fulfill({json:rows}))
 await page.route(backendUrl+'/rest/v1/collections?*',r=>r.fulfill({json:[state.collections[0],{...state.collections[0],id:crypto.randomUUID(),is_automatic:true,collection_items:[{items:{id:'a'}},{items:{id:'b'}}]}]}))
 await page.goto('/')
 await expect(page.getByRole('link',{name:'Saiba sua posição nos rankings'})).toHaveAttribute('href','/explorar#ranking')
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('link',{name:'Explorar'}).click()
 await expect(page.locator('.ranking-podium-medal')).toHaveText(['1','2','3'])
 await expect(page.locator('.ranking-podium .is-community-champion')).toHaveCount(3)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 await page.getByRole('link',{name:'Buscar na comunidade',exact:true}).click()
 await expect(page.locator('.explore-grid .collection-type-badge')).toHaveCount(2)
 await expect(page.locator('.explore-grid .is-automatic-shell .is-automatic-badge')).toHaveCount(1)
 await expect(page.locator('.explore-grid .collection-automatic-note')).toHaveCount(0)
})
