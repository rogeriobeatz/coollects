import type {Metadata} from 'next'
import {Screen} from '@/components/screen'
import {SeriesWorkspace} from '@/components/series-workspace'

export const metadata:Metadata={title:'Séries do acervo'}

export default function SeriesPage(){
 return <Screen active="itens" title="Séries do" accent="seu acervo." subtitle="Séries identificadas a partir dos dados das cartelas, independentes das suas coleções.">
  <SeriesWorkspace/>
 </Screen>
}
