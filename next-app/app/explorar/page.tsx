import type { Metadata } from 'next'
import { Suspense } from 'react'
import '../rankings.css'
import { Screen } from '@/components/screen'
import { ExploreShowcase } from '@/components/explore-showcase'
import { EventPreview } from './agenda/cards'
import { loadAgenda } from './agenda/data'

export const metadata: Metadata = { title: 'Explorar' }
export const dynamic = 'force-dynamic'

async function UpcomingEvents() {
  const { today, events } = await loadAgenda()
  return <EventPreview events={events} today={today} />
}

export default function ExplorePage() {
  return <Screen compact active="explorar" title="" subtitle="">
    <ExploreShowcase eventsSlot={<Suspense fallback={<p className="event-muted" role="status">Carregando próximos eventos…</p>}><UpcomingEvents /></Suspense>} />
  </Screen>
}
