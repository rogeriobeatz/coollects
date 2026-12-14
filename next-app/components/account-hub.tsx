'use client'
import {Achievements} from './journey'
import {useEffect,useState} from 'react'
import Link from 'next/link'
import {Bell,ChevronRight,LogOut,Settings,UserRound,Trophy} from 'lucide-react'
import {useRouter} from 'next/navigation'
import {useAccount} from '@/hooks/use-account'
import {getBrowserClient} from '@/lib/supabase/client'
import {CollectorAvatar} from './collector-avatar'
import {AuthGate} from './auth-gate'

type ProfileIdentity={id:string;username:string;display_name:string}
export function AccountHub(){return <AuthGate>{userId=><AccountHubContent userId={userId}/>}</AuthGate>}
function AccountHubContent({userId}:{userId:string}){
 const [profile,setProfile]=useState<ProfileIdentity|null>(null)
 const [error,setError]=useState(false)
 const [retry,setRetry]=useState(0)
 const router=useRouter()
 useEffect(()=>{
  const db=getBrowserClient();if(!db){setError(true);return}
  let active=true;setError(false)
  void Promise.resolve(db.from('profiles').select('id,username,display_name').eq('id',userId).maybeSingle())
   .then(({data,error})=>{if(!active)return;if(error||!data){setError(true);return}setProfile(data as ProfileIdentity)})
   .catch(()=>{if(active)setError(true)})
  return()=>{active=false}
 },[userId,retry])
 async function signOut(){
  const db=getBrowserClient();if(!db)return
  const {error}=await db.auth.signOut()
  if(!error){router.replace('/');router.refresh()}
 }
 return <section className="account-hub">
  <header className="account-hub-heading"><span className="kicker">SEU ESPAÇO</span><h1>Conta</h1><p>Seu perfil, suas atividades e suas preferências.</p></header>
  <Achievements/>
  {profile?<Link href="/perfil" className="account-identity"><CollectorAvatar name={profile.display_name} seed={profile.id} size="lg"/><span><strong>{profile.display_name}</strong><small>@{profile.username} · Ver perfil público</small></span><ChevronRight size={19}/></Link>
   :error?<p role="alert" className="scan-notice">Não foi possível carregar seu perfil. <button type="button" onClick={()=>setRetry(v=>v+1)}>Tentar novamente</button></p>
   :<div className="account-identity" aria-busy="true">Carregando perfil…</div>}
  <div className="account-hub-links">
   <Link href="/notificacoes"><span className="account-link-icon"><Bell size={19}/></span><span><strong>Notificações</strong><small>Novos seguidores, curtidas e atividade</small></span><ChevronRight size={18}/></Link>
   <Link href="/perfil"><span className="account-link-icon"><UserRound size={19}/></span><span><strong>Meu perfil</strong><small>Visualize sua presença na comunidade</small></span><ChevronRight size={18}/></Link>
   <Link href="/perfil/editar"><span className="account-link-icon"><Settings size={19}/></span><span><strong>Editar perfil e conta</strong><small>Foto, nome, usuário e preferências</small></span><ChevronRight size={18}/></Link>
   <Link href="/explorar#ranking"><span className="account-link-icon"><Trophy size={19}/></span><span><strong>Rankings</strong><small>Destaques da comunidade</small></span><ChevronRight size={18}/></Link>
  </div>
  <button className="account-signout" type="button" onClick={()=>void signOut()}><LogOut size={17}/> Sair da conta</button>
 </section>
}
