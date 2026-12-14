import Link from 'next/link'
import { ArrowLeft, Search } from 'lucide-react'
import { BrandLogo } from './brand-logo'
import {HeaderNotifications} from './header-notifications'
import { HeaderAccount } from './header-account'

export function AppHeader({backHref,notificationsCurrent}:{backHref?:string;notificationsCurrent?:boolean}){
 return <header className="topbar app-header">
  {backHref&&<Link href={backHref} className="back" aria-label="Voltar"><ArrowLeft size={22}/></Link>}
  {!backHref&&<Link className="back" href="/explorar#busca" aria-label="Buscar na comunidade"><Search size={21}/></Link>}
  <Link href="/" className="screen-logo" aria-label="Coollects — início"><BrandLogo/></Link>
  <HeaderNotifications current={notificationsCurrent}/>
  <HeaderAccount/>
 </header>
}
