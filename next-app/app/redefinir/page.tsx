'use client'

import {useEffect,useRef,useState,type FormEvent} from 'react'
import Link from 'next/link'
import {BrandLogo} from '@/components/brand-logo'
import {createRecoveryClient,takeRecoveryLink} from '@/lib/supabase/recovery'

export default function NewPasswordPage(){
 const client=useRef<ReturnType<typeof createRecoveryClient>>(null)
 const verification=useRef<Promise<boolean>|null>(null)
 const [phase,setPhase]=useState<'checking'|'ready'|'invalid'|'done'>('checking')
 const [password,setPassword]=useState('')
 const [confirmation,setConfirmation]=useState('')
 const [show,setShow]=useState(false)
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')

 useEffect(()=>{
  let active=true
  if(!verification.current){
   const tokens=takeRecoveryLink()
   const db=tokens?createRecoveryClient():null
   client.current=db
   verification.current=db&&tokens
    ?db.auth.setSession(tokens).then(({data,error})=>!error&&Boolean(data.user)).catch(()=>false)
    :Promise.resolve(false)
  }
  void verification.current.then(valid=>{if(active)setPhase(valid?'ready':'invalid')})
  return()=>{active=false}
 },[])

 async function submit(event:FormEvent){
  event.preventDefault()
  const db=client.current
  if(!db||phase!=='ready'||busy)return
  if(password.length<8){setMessage('Use pelo menos 8 caracteres.');return}
  if(password!==confirmation){setMessage('As senhas não coincidem.');return}
  setBusy(true)
  setMessage('')
  try{
   const {error}=await db.auth.updateUser({password})
   if(error){
    if(error.status===401||error.code==='session_not_found'){
     setPhase('invalid')
     return
    }
    setMessage(error.code==='same_password'?'Escolha uma senha diferente da anterior.':error.code==='weak_password'?'Escolha uma senha mais forte.':'Não foi possível atualizar a senha. Tente novamente.')
    return
   }
   client.current=null
   setPhase('done')
   setPassword('')
   setConfirmation('')
   void db.auth.signOut({scope:'local'}).catch(()=>{})
  }catch{setMessage('Não foi possível conectar. Verifique sua internet e tente novamente.')}
  finally{setBusy(false)}
 }

 return <main className="auth-page">
  <div className="auth-brand"><BrandLogo/></div>
  <div className="auth-sheet">
   <h1>{phase==='done'?<>Senha<br/><em>atualizada.</em></>:<>Uma nova<br/><em>senha.</em></>}</h1>
   {phase==='checking'&&<p role="status">Verificando link…</p>}
   {phase==='invalid'&&<p role="alert">Este link não pode mais ser usado. Peça um novo e abra o e-mail mais recente.</p>}
   {phase==='done'&&<p role="status">Sua senha foi alterada. Entre com a nova senha para acessar sua conta.</p>}
   {phase==='ready'&&<form onSubmit={submit}>
    <label className="field-label">Nova senha<input type={show?'text':'password'} autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></label>
    <label className="field-label">Confirme a nova senha<input type={show?'text':'password'} autoComplete="new-password" minLength={8} required value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label>
    <label><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/> Mostrar senhas</label>
    <button className="save-item-button" disabled={busy}>{busy?'Atualizando…':'Salvar nova senha'}</button>
   </form>}
   {message&&<p role="alert" className="auth-message">{message}</p>}
   {phase==='done'
    ?<Link href="/entrar" className="auth-back">Entrar com a nova senha</Link>
    :phase!=='checking'&&<Link href="/recuperar" className="auth-back">Solicitar outro link</Link>}
  </div>
 </main>
}
