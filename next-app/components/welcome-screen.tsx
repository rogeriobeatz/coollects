import {Showcase} from './showcase'
import Link from 'next/link'
import {EntryLink} from './entry-link'
import {WelcomeLogo} from './welcome-logo'

export function WelcomeScreen(){
 return <main className="welcome-page welcome-gallery" data-entry-page="home">
  <Showcase/>
  <div className="welcome-brand" data-entry-logo><WelcomeLogo/></div>
  <section data-entry-panel className="welcome-content" aria-labelledby="welcome-title">
   <h1 id="welcome-title">Você coleciona.<br/><em>O Coollects organiza.</em></h1>
   <div className="welcome-actions">
    <EntryLink href="/comecar" destination="start" className="welcome-start">Começar minha coleção</EntryLink>
    <EntryLink href="/entrar?next=/" destination="login" className="welcome-enter">Entrar</EntryLink>
   </div>
  </section>
  <footer className="welcome-footer"><div><Link href="/privacidade">Privacidade</Link><span aria-hidden="true">·</span><Link href="/termos">Termos</Link></div></footer>
 </main>
}
