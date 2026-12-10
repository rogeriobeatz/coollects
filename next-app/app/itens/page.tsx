import type { Metadata } from 'next'
import { Screen } from '@/components/screen'
import { ItemLibrary } from '@/components/item-library'
export const metadata:Metadata={title:'Meus itens'}
export default function ItemsPage(){return <Screen active="itens" title="" subtitle="" compact backHref={null}><ItemLibrary/></Screen>}
