'use client'

import {useState,type FormEvent} from 'react'
import Link from 'next/link'
import {BrandLogo} from '@/components/brand-logo'
import {createRecoveryClient} from '@/lib/supabase/recovery'

export default function RecoverPage(){
 const [email,setEmail]=useState('')
 const [message,setMessage]=useState('')
 const [busy,setBusy]=useState(false)
 const [sent,setSent]=useState(false)

 async function submit(event:FormEvent){
  event.preventDefault()
  if(busy)return
  const db=createRecoveryClient()
  if(!db){setMessage('O acesso está temporariamente indisponível. Tente mais tarde.');return}
  setBusy(true)
  setMessage('')
  try{
   const {error}=await db.auth.resetPasswordForEmail(email.trim(),{
    redirectTo:location.origin+'/auth/callback?next=/redefinir'
   })
   if(error){
    setMessage(error.status===429||error.code==='over_email_send_rate_limit'
     ?'Aguarde alguns instantes antes de pedir outro link.'
     :'Não foi possível enviar o e-mail agora. Tente novamente mais tarde.')
    return
   }
   setSent(true)
  }catch{
   setMessage('Não foi possível conectar. Verifique sua internet e tente novamente.')
  }finally{setBusy(false)}
 }
 return <main className="auth-page">
  <div className="auth-brand"><BrandLogo/></div>
  <div className="auth-sheet">
   <h1>{sent?<>Confira seu<br/><em>e-mail.</em></>:<>Esqueceu a<br/><em>senha?</em></>}</h1>
   {sent?<>
    <p role="status">Se houver uma conta com esse e-mail, você receberá um link para escolher uma nova senha.</p>
    <p>Confira o spam. Se você pediu mais de um link, use apenas o mais recente.</p>
    <button type="button" className="save-item-button" onClick={()=>{setSent(false);setMessage('')}}>Usar outro e-mail ou reenviar</button>
   </>:<>
    <p>Informe o e-mail da sua conta para receber um link de recuperação.</p>
    <form onSubmit={submit}>
     <label className="field-label">E-mail<input type="email" autoComplete="email" autoCapitalize="none" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
     <button className="save-item-button" disabled={busy}>{busy?'Enviando…':'Enviar link de recuperação'}</button>
    </form>
   </>}
   {message&&<p role="alert" className="auth-message">{message}</p>}
   <Link href="/entrar" className="auth-back">Voltar ao login</Link>
  </div>
 </main>
}
