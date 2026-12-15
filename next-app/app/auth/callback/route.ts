import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { safeAuthNext } from '@/lib/auth-redirect'
export async function GET(request:Request){
 const url=new URL(request.url)
 const code=url.searchParams.get('code')
 // The browser preserves the recovery fragment during this redirect. Old
 // PKCE recovery links need to be reissued to use the dedicated flow.
 if(url.searchParams.get('next')==='/redefinir'){
  const target=new URL('/redefinir',url.origin)
  if(code)target.searchParams.set('erro','link-antigo')
  const response=NextResponse.redirect(target)
  response.headers.set('Cache-Control','no-store')
  response.headers.set('Referrer-Policy','no-referrer')
  return response
 }
 const next=safeAuthNext(url.searchParams.get('next'))
 if(!code)return NextResponse.redirect(new URL('/entrar?erro=link',url.origin))
 try{
  const supabase=await createSupabaseServerClient()
  const {error}=await supabase.auth.exchangeCodeForSession(code)
  if(error)throw error
  return NextResponse.redirect(new URL(next,url.origin))
 }catch{return NextResponse.redirect(new URL('/entrar?erro=confirmacao',url.origin))}
}
