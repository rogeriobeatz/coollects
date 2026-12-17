import { AgendaViews } from './views'
import { loadAgenda } from './data'
import type { Metadata } from 'next'
import { Screen } from '@/components/screen'

export const metadata: Metadata = { title: 'Agenda automotiva de Curitiba' }
export const dynamic = 'force-dynamic'

export default async function AgendaPage() {
  const { today, end, events } = await loadAgenda()
  return <Screen active="explorar" backHref="/explorar" compact title="Eventos" subtitle="">
    <AgendaViews today={today} end={end} events={events} />
  </Screen>
}
