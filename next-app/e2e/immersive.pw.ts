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
  await page.keyboard.press('ArrowRight')
  await expect(dialog.locator('.cc-focus-gearhead')).toHaveAttribute('aria-hidden','false')
  await page.keyboard.press('ArrowLeft')
  await dialog.locator('.focus-stage').dblclick()
  await expect(dialog.locator('.focus-tilt')).toHaveCSS('--focus-zoom','1.65')
  await expect(dialog.locator('.cc-item-cover img')).toHaveCSS('object-fit','cover')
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

test('HiperFoco inicia movimento e mantém os controles nas bordas',async({page})=>{
 await page.setViewportSize({width:375,height:812})
 await page.emulateMedia({reducedMotion:'no-preference'})
 await page.addInitScript(()=>{
  Object.defineProperty(DeviceOrientationEvent,'requestPermission',{value:async()=>'granted'})
 })
 await mockAcervo(page)
 await page.goto('/item/'+itemId)
 const front=page.locator('.item-flip-front')
 await expect(front).toBeVisible()
 const gap=await front.evaluate(el=>el.querySelector('.cc-card-footer')!.getBoundingClientRect().top-el.querySelector('.cc-card-subline')!.getBoundingClientRect().bottom)
 expect(gap).toBeLessThan(20)
 await page.getByRole('button',{name:/Ver em HiperFoco/}).click()
 const dialog=page.getByRole('dialog',{name:'HiperFoco'})
 await expect(async()=>{
  await page.evaluate(()=>{
  for(const gamma of [1,6])window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{gamma,beta:20}))
  })
  expect(await dialog.locator('.focus-tilt').evaluate(el=>el.style.getPropertyValue('--yaw'))).toBe('5deg')
 }).toPass()
 expect((await dialog.locator('header').boundingBox())!.y).toBeLessThan(24)
 expect((await dialog.locator('footer').boundingBox())!.y).toBeGreaterThan(680)
 const fx=dialog.getByRole('button',{name:'Efeitos visuais'})
 await expect(dialog.locator('.focus-mist')).toHaveCount(2)
 await fx.click()
 await expect(dialog.locator('.focus-mist')).toHaveCount(0)
 await expect(fx).toHaveAttribute('aria-pressed','false')
 await expect(dialog.locator('.focus-stars')).toHaveCount(0)
})
