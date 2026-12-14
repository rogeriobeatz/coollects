import type { Metadata } from 'next'
import '../rankings.css'
import { Screen } from '@/components/screen'
import { ExploreShowcase } from '@/components/explore-showcase'
export const metadata:Metadata={title:'Explorar'}
export default function ExplorePage(){return <Screen compact active="explorar" title="" subtitle=""><ExploreShowcase/></Screen>}
