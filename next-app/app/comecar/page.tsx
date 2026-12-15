import Link from 'next/link'
import {EntryLink} from '@/components/entry-link'
import {BrandLogo} from '@/components/brand-logo'
import {FirstMini} from '@/components/first-mini'

export const metadata={title:'Começar minha coleção'}

export default function StartCollection(){
 return <main className="welcome-page welcome-onboarding" data-entry-page="start">
  <div className="welcome-brand"><EntryLink href="/" destination="home" aria-label="Voltar ao início" data-entry-logo><BrandLogo/></EntryLink></div>
  <section data-entry-panel className="welcome-content" aria-labelledby="start-title">
   <h1 id="start-title">Sua primeira miniatura</h1>
   <div className="welcome-actions"><FirstMini/><Link href="/registrar?next=/" className="welcome-enter">Pular cadastro do item</Link></div>
  </section>
 </main>
}
