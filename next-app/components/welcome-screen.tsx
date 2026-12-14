import {FirstMini} from './first-mini'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { WelcomeLogo } from './welcome-logo'

export function WelcomeScreen() {
 return <main className="welcome-page">
  <div className="welcome-brand"><WelcomeLogo/></div>
  <section className="welcome-content" aria-labelledby="welcome-title">
   <p className="welcome-eyebrow">CADA COLECIONADOR TEM UMA HISTÓRIA</p>
   <h1 id="welcome-title">Você coleciona.<br/><em>O Coollects organiza.</em></h1>
   <p className="welcome-description">Fotografe sua miniatura, conte como ela chegou até você e descubra quem compartilha essa paixão.</p>
   <div className="welcome-actions">
    <FirstMini/>
    <Link href="/registrar?next=/" className="welcome-create">Criar conta <ArrowRight size={20}/></Link>
    <Link href="/entrar?next=/" className="welcome-signin">Já tenho conta · Entrar</Link>
    <Link href="/explorar" className="welcome-explore">Explorar coleções <ArrowRight size={15}/></Link>
   </div>
  </section>
  <footer className="welcome-footer"><span>FEITO PARA QUEM COLECIONA.</span><div><Link href="/privacidade">Privacidade</Link><span aria-hidden="true">·</span><Link href="/termos">Termos</Link></div></footer>
 </main>
}
