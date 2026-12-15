import { test, expect } from '@playwright/test'
import {mockAcervo,backendUrl} from './helpers/acervo'

const leaked=/Configure o Supabase|Conecte o Supabase|Supabase ainda n[aã]o configurado|Documento inicial de desenvolvimento|Antes do lan[cç]amento p[uú]blico|Erro de migra[cç][aã]o/i
for(const viewport of [{width:320,height:780},{width:390,height:844}]){
 test.describe('Coollects mobile '+viewport.width+'px',()=>{
  test.use({viewport})
  test('Boas-vindas oferece acesso imediato e não tem rolagem horizontal',async({page})=>{
   await page.goto('/')
   await expect(page.getByRole('heading',{name:/Você coleciona. O Coollects organiza./i})).toBeVisible()
   await expect(page.locator('.official-logo')).toBeVisible()
   await expect(page.getByRole('link',{name:'Criar conta',exact:true})).toHaveCount(0)
   await expect(page.getByRole('link',{name:'Entrar',exact:true})).toHaveAttribute('href','/entrar?next=/')
   await page.getByRole('link',{name:'Começar minha coleção',exact:true}).click()
   await page.getByRole('link',{name:'Pular cadastro do item',exact:true}).click()
   await expect(page.getByRole('heading',{name:/Comece seu universo/i})).toBeVisible()
   await expect(page.locator('body')).not.toContainText(leaked)
   const fits=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)
   expect(fits).toBe(true)
  })
  test('A navegação entre telas funciona',async({page})=>{
   await page.goto('/')
   await page.getByRole('link',{name:'Explorar coleções',exact:true}).click()
    await expect(page.getByRole('heading',{name:'Explorar',exact:true})).toBeVisible()
   await page.getByRole('link',{name:'Coleções'}).last().click()
   await expect(page).toHaveURL(/\/colecoes$/)
   await expect(page.getByRole('heading',{name:/Minhas coleções/i})).toBeVisible()
   await expect(page.getByRole('navigation',{name:'Navegação principal'}).getByRole('link',{name:'Explorar'})).toHaveAttribute('href','/explorar')
   await page.goto('/perfil')
   await expect(page).toHaveURL(/\/perfil$/)
   await expect(page.getByRole('heading',{name:'Entre para salvar seu acervo'})).toBeVisible()
   await expect(page.getByRole('link',{name:'Entrar',exact:true})).toHaveAttribute('href','/entrar?next=%2Fperfil')
   await expect(page.locator('body')).not.toContainText(leaked)
  })
  test('Login tem formulário e não mostra detalhes de infraestrutura',async({page})=>{
   await page.goto('/entrar')
   await expect(page.getByRole('heading',{name:/Bem-vindo de volta/i})).toBeVisible()
   await expect(page.getByLabel('E-mail')).toBeVisible()
   await expect(page.getByLabel('Senha')).toBeVisible()
   await expect(page.locator('body')).not.toContainText(leaked)
  })
  test('Erro 404 possui recuperação para a Home',async({page})=>{
   const res=await page.goto('/url-inexistente-para-testes')
   expect(res?.status()).toBe(404)
   await expect(page.getByRole('heading',{name:/Essa página não está por aqui/i})).toBeVisible()
   await expect(page.getByRole('link',{name:'Voltar ao início'})).toBeVisible()
  })
 })
}

test('PWA oferece ação contextual e campos sem zoom automático',async({page})=>{
 await page.setViewportSize({width:390,height:844})
 await page.goto('/colecao/00000000-0000-0000-0000-000000000000')
 await expect(page.getByRole('navigation',{name:'Navegação principal'}).getByRole('link',{name:'Adicionar'})).toBeVisible()
 await expect(page.getByRole('navigation',{name:'Navegação principal'}).getByRole('link')).toHaveCount(5)
 await page.goto('/entrar')
 const font=await page.getByLabel('E-mail').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))
 expect(font).toBeGreaterThanOrEqual(16)
})


test('PWA do iPhone prepara status bar translúcida e viewport edge-to-edge',async({page})=>{
 await page.setViewportSize({width:390,height:844})
 await page.goto('/explorar')
 await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content','yes')
 await expect(page.locator('meta[name="mobile-web-app-capable"]')).toHaveAttribute('content','yes')
 await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute('content','black-translucent')
 await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content',/viewport-fit=cover/)
 await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content','#6125BF')
 const header=page.locator('.app-frame > .topbar')
 await expect(header).toHaveCSS('background-color','rgb(97, 37, 191)')
 // Ordinary tabs retain the existing header; the safe-area inset is PWA-only.
 expect(await page.evaluate(()=>matchMedia('(display-mode: standalone)').matches)).toBe(false)
 await expect(header).toHaveCSS('min-height','76px')
 const top=await header.boundingBox()
 expect(top).not.toBeNull()
 expect(top!.y).toBe(0)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})


test('Aviso de novidades não bloqueia a navegação quando não consegue salvar a dispensa',async({page})=>{
 await mockAcervo(page)
 await page.route(backendUrl+'/rest/v1/user_announcements_seen*',route=>{
  if(route.request().method()==='GET')return route.fulfill({status:200,json:[]})
  if(route.request().method()==='POST')return route.fulfill({status:500,json:{message:'Temporary test failure'}})
  return route.fallback()
 })
 await page.goto('/')
 const dialog=page.getByRole('dialog',{name:'Sua coleção ficou mais social!'})
 await expect(dialog).toBeVisible()
 await dialog.getByRole('button',{name:'Entendi, vamos colecionar!'}).click()
 await expect(dialog).toHaveCount(0)
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('link',{name:'Coleções'}).click()
  await expect(page).toHaveURL(/\/colecoes$/)
})
