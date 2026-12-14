import type { Metadata } from 'next'
import '../rankings.css'
import { Screen } from '@/components/screen'
import { ExploreShowcase } from '@/components/explore-showcase'
import { CommunityRankings } from '@/components/community-rankings'
export const metadata:Metadata={title:'Explorar'}
export default function ExplorePage(){return <Screen compact active="explorar" title="" subtitle=""><header className="explore-heading"><h1>Explorar</h1><p>Descubra colecionadores, veículos, coleções e rankings da comunidade.</p></header><CommunityRankings/><ExploreShowcase/></Screen>}
