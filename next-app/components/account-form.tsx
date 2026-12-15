'use client'
import { useState,type FormEvent } from 'react'
import Link from 'next/link'
import {EntryLink} from './entry-link'
import { useRouter,useSearchParams } from 'next/navigation'
import {bindMini,firstMiniPath} from '@/lib/first-mini'
import { safeAuthNext } from '@/lib/auth-redirect'
import { ArrowRight, LockKeyhole, UserRound } from 'lucide-react'
import { BrandLogo } from './brand-logo'
import { getBrowserClient } from '@/lib/supabase/client'
export function AccountForm({mode}:{mode:'login'|'register'}){
 const router=useRouter()
 const params=useSearchParams()
 const destination=safeAuthNext(params.get('next'))
 const [email,setEmail]=useState('')
 const [password,setPassword]=useState('')
 const [name,setName]=useState('')
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const register=mode==='register'
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  const client=getBrowserClient()
  if(!client){setMessage('O acesso está temporariamente indisponível. Tente novamente em alguns minutos.');return}
  if(password.length<8){setMessage('A senha deve ter pelo menos 8 caracteres.');return}
  if(register&&name.trim().length<2){setMessage('Informe um nome com pelo menos 2 caracteres.');return}
  setBusy(true);setMessage('')
  try{
   if(register){
    const {data,error}=await client.auth.signUp({email,password,options:{data:{display_name:name.trim()},emailRedirectTo:window.location.origin+'/auth/callback?next='+encodeURIComponent(destination)}})
    if(error)throw error
    if(destination===firstMiniPath&&data.user){
     try{bindMini(data.user.id)}catch{setMessage('Conta criada. Não foi possível recuperar a foto nesta aba.')}
    }
    if(data.session){router.replace(destination);router.refresh()}else setMessage('Cadastro realizado! Confirme o e-mail e volte a esta aba para entrar.')
   }else{
    const {error}=await client.auth.signInWithPassword({email,password})
    if(error)throw error
    router.replace(destination);router.refresh()
   }
  }catch{setMessage(register?'Não foi possível concluir o cadastro. Confira os dados e tente novamente.':'Não foi possível entrar. Confira seu e-mail e senha.')}
  finally{setBusy(false)}
 }
 return <main className="auth-page" data-entry-page={register?undefined:"login"}><div className="auth-brand"><EntryLink href="/" destination="home" aria-label="Coollects início" data-entry-logo><BrandLogo/></EntryLink><p>VOCÊ COLECIONA. O COOLLECTS ORGANIZA.</p><span aria-hidden="true">✳</span></div><div className="auth-sheet" data-entry-panel><span className="auth-emblem">{register?<UserRound size={26}/>:<LockKeyhole size={26}/>}</span><h1>{register?'Comece seu':'Bem-vindo de'}<br/><em>{register?'universo.':'volta!'}</em></h1><p>{register?'Crie sua conta e guarde suas paixões em um só lugar.':'Seu acervo está esperando por você.'}</p><form onSubmit={submit}>
 {register&&<label className="field-label">Como podemos te chamar?<input required minLength={2} maxLength={60} autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Seu nome"/></label>}
 <label className="field-label">E-mail<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="voce@exemplo.com"/></label>
 <label className="field-label">Senha<input required minLength={8} type="password" autoComplete={register?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Pelo menos 8 caracteres"/></label>
 <button disabled={busy} className="save-item-button">{busy?'Aguarde...':register?(destination===firstMiniPath?'Criar conta e salvar miniatura':'Criar minha conta'):'Entrar'} <ArrowRight size={19}/></button>
 </form>{message&&<p className="auth-message" role="status">{message}</p>}
 {!register&&params.get('erro')&&<p role="alert" className="auth-message">O link de acesso expirou ou não pôde ser confirmado. Solicite outro link ou entre novamente.</p>}
 {!register&&<Link href="/recuperar" className="auth-back">Esqueceu sua senha?</Link>}
 <div className="auth-toggle">{register?'Já tem uma conta?':'Ainda não tem conta?'} <Link href={(register?'/entrar':'/registrar')+'?next='+encodeURIComponent(destination)}>{register?'Entrar':'Cadastre-se'}</Link></div>
 <EntryLink className="auth-back" href="/" destination="home">Voltar para o Coollects</EntryLink><p className="auth-legal">Ao continuar, confira nossa <Link href="/privacidade">política de privacidade</Link> e nossos <Link href="/termos">termos</Link>.</p></div></main>
}
