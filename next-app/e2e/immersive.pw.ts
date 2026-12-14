import {expect,test} from '@playwright/test'
import {backendUrl,mockAcervo,ownerId,itemId,item} from './helpers/acervo'

for(const width of [320,390,430]){
 test('Vitrine e HiperFoco por toque e teclado '+width,async({page})=>{
  await page.setViewportSize({width,height:844})
  await page.route('**/api/showcase',r=>r.fulfill({json:[]}))
  await page.goto('/')
  await expect(page.locator('.fan-open')).toBeVisible()
  await page.screenshot({path:'.next/artifacts/entrada-'+width+'.png'})
  const slide=page.locator('.fan-open')
  const original=await slide.getAttribute('aria-label')
  await page.mouse.move(width/2,320)
  await page.mouse.down()
  await page.mouse.move(width/2-80,320,{steps:8})
  await page.mouse.up()
  await expect(slide).not.toHaveAttribute('aria-label',original!)
  await slide.click()
  const dialog=page.getByRole('dialog',{name:'HiperFoco'})
  await expect(dialog).toBeVisible()
  await page.screenshot({path:'.next/artifacts/hiper-'+width+'.png'})
  await dialog.getByRole('button',{name:'Virar'}).click()
  await expect(dialog.locator('.cc-focus-gearhead')).toHaveAttribute('aria-hidden','false')
  await page.keyboard.press('ArrowLeft')
  await dialog.getByRole('button',{name:'Zoom'}).click()
  await expect(dialog.locator('.focus-tilt')).toHaveClass(/enlarged/)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('link',{name:/Já tenho conta/})).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 })
}

test('Vitrine exibe crédito e história com movimento reduzido',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.route('**/api/showcase',r=>r.fulfill({json:[{...item,author:{username:'teste'},photo:'/brand/coollects.png',notes:'Minha primeira peça'}]}))
 await page.goto('/')
 await expect(page.getByRole('link',{name:'@teste'})).toHaveAttribute('href','/u/teste')
 await expect(page.getByText('Minha primeira peça')).toBeVisible()
 await expect(page.getByLabel('Próxima',{exact:true})).toHaveCount(0)
})

test('Conquista, acabamento e HiperFoco no detalhe',async({page})=>{
 await mockAcervo(page)
 let first=true
 await page.route(backendUrl+'/rest/v1/rpc/visit_collector',r=>{
  const row={owner_id:ownerId,best:100,streak:5,finish:r.request().postDataJSON().p_finish||'classic',earned:first?['days-5']:[],badges:['days-5']}
  first=false
  return r.fulfill({json:row})
 })
 await page.goto('/conta')
 await page.getByLabel('Fechar conquista').click()
 await page.locator('details.awards summary').click()
 await page.getByRole('button',{name:/Dourado/}).click()
 await expect(page.getByRole('button',{name:/Dourado/})).toHaveAttribute('aria-pressed','true')
 await page.goto('/item/'+itemId)
 await page.getByRole('button',{name:/Ver em HiperFoco/}).click()
 await expect(page.getByRole('dialog',{name:'HiperFoco'})).toBeVisible()
})
