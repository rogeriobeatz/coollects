import type {Metadata} from 'next'
import {Screen} from '@/components/screen'
import {SeriesWorkspace} from '@/components/series-workspace'

export const metadata:Metadata={title:'Séries do acervo'}

export default function SeriesPage(){
 return <Screen active="itens" title="Séries do" accent="seu acervo." subtitle="Veja as séries reconhecidas nas miniaturas que você já cadastrou.">
  <SeriesWorkspace/>
 </Screen>
}
