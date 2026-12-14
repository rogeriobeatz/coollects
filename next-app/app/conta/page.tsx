import type {Metadata} from 'next'
import '../account-hub.css'
import {Screen} from '@/components/screen'
import {AccountHub} from '@/components/account-hub'
export const metadata:Metadata={title:'Minha conta'}
export default function AccountPage(){return <Screen compact active="perfil" title="" subtitle=""><AccountHub/></Screen>}
