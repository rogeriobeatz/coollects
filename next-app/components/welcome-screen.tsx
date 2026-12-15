import {Showcase} from './showcase'
import Link from 'next/link'
import {WelcomeLogo} from './welcome-logo'

export function WelcomeScreen(){
 return <main className="welcome-page welcome-gallery">
  <div className="welcome-brand"><WelcomeLogo/></div>
  <section className="welcome-content" aria-labelledby="welcome-title">
   <h1 id="welcome-title">Você coleciona.<br/><em>O Coollects organiza.</em></h1>
   <Showcase/>
   <div className="welcome-actions">
    <Link href="/comecar" className="welcome-start">Começar minha coleção</Link>
    <Link href="/entrar?next=/" className="welcome-enter">Entrar</Link>
   </div>
  </section>
  <footer className="welcome-footer"><div><Link href="/privacidade">Privacidade</Link><span aria-hidden="true">·</span><Link href="/termos">Termos</Link></div></footer>
 </main>
}
