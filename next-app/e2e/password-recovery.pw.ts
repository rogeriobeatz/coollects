import {expect,test} from '@playwright/test'
import {backendUrl,ownerId} from './helpers/acervo'

test('Recuperação abre em outro navegador e permite entrar com a nova senha',async({browser,page})=>{
 const email='recovery@example.invalid'
 const password='NovaSenha123!'
 const user={id:ownerId,aud:'authenticated',role:'authenticated',email,app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z'}
 const encode=(value:unknown)=>Buffer.from(JSON.stringify(value)).toString('base64url')
 const access=encode({alg:'HS256',typ:'JWT'})+'.'+encode({exp:Math.floor(Date.now()/1000)+3600,sub:ownerId})+'.test'
 let redirect=''
 await page.route(backendUrl+'/auth/v1/recover**',route=>{
  expect(route.request().postDataJSON()).toMatchObject({email})
  expect(route.request().postDataJSON().code_challenge).toBeFalsy()
  redirect=new URL(route.request().url()).searchParams.get('redirect_to')||''
  return route.fulfill({json:{}})
 })
 await page.goto('/recuperar')
 await page.getByLabel('E-mail').fill(email)
 await page.getByRole('button',{name:'Enviar link de recuperação'}).click()
 await expect(page.getByRole('status')).toContainText('Se houver uma conta')
 expect(redirect).toContain('/auth/callback?next=/redefinir')
 const context=await browser.newContext()
 try{
  const other=await context.newPage()
  await other.route(url=>['127.0.0.1','localhost'].includes(url.hostname)&&!url.pathname.startsWith('/_next/'),route=>{
   const headers={...route.request().headers()}
   delete headers.cookie
   return route.continue({headers})
  })
  let changed=false
  await other.route(backendUrl+'/auth/v1/user',route=>{
   if(route.request().method()==='PUT'){
    expect(route.request().postDataJSON()).toMatchObject({password})
    changed=true
   }
   return route.fulfill({json:user})
  })
  await other.route(backendUrl+'/auth/v1/logout**',route=>route.fulfill({status:204}))
  await other.route(backendUrl+'/auth/v1/token?grant_type=password',route=>{
   expect(changed).toBe(true)
   expect(route.request().postDataJSON()).toMatchObject({email,password})
   return route.fulfill({json:{access_token:access,refresh_token:'test-login-refresh',expires_in:3600,token_type:'bearer',user}})
  })
  await other.goto(redirect+'#'+new URLSearchParams({access_token:access,refresh_token:'test-recovery-refresh',type:'recovery'}))
  await expect(other).toHaveURL(/\/redefinir$/)
  await other.getByLabel('Nova senha',{exact:true}).fill(password)
  await other.getByLabel('Confirme a nova senha').fill(password)
  await other.getByRole('button',{name:'Salvar nova senha'}).click()
  await expect(other.getByRole('status')).toContainText('Sua senha foi alterada')
  await expect(other.getByRole('link',{name:'Entrar com a nova senha'})).toHaveAttribute('href','/entrar')
  await other.goto(new URL('/entrar?next=/explorar',redirect).href)
  await other.getByLabel('E-mail').fill(email)
  await other.getByLabel('Senha',{exact:true}).fill(password)
  await other.getByRole('button',{name:'Entrar',exact:true}).click()
  await expect(other).toHaveURL(/\/explorar$/)
 }finally{await context.close()}
})

test('Link expirado orienta a pedir outro sem apresentar formulário de senha',async({page})=>{
 await page.goto('/redefinir#error_code=otp_expired')
 await expect(page.getByText(/Este link não pode mais ser usado/)).toBeVisible()
 await expect(page.getByRole('link',{name:'Solicitar outro link'})).toHaveAttribute('href','/recuperar')
 await expect(page.getByRole('button',{name:'Salvar nova senha'})).toHaveCount(0)
})
