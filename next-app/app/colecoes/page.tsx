import type { Metadata } from 'next'
import { Screen } from '@/components/screen'
import { CollectionWorkspace } from '@/components/collection-workspace'
export const metadata:Metadata={title:'Minhas coleções'}
export default function CollectionsPage(){
 return <Screen active="colecoes" title="Minhas" accent="coleções." subtitle="Coleções manuais e agrupamentos automáticos, lado a lado. Você coleciona. O Coollects organiza."><CollectionWorkspace/></Screen>
}
