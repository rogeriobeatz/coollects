import Link from 'next/link'
import {CalendarDays} from 'lucide-react'
import type { Metadata } from 'next'
import '../rankings.css'
import { Screen } from '@/components/screen'
import { ExploreShowcase } from '@/components/explore-showcase'
export const metadata:Metadata={title:'Explorar'}
export default function ExplorePage(){return <Screen compact active="explorar" title="" subtitle=""><Link href="/explorar/agenda" className="ranking-banner"><CalendarDays size={23}/><span>Agenda automotiva</span><span aria-hidden="true">→</span></Link><ExploreShowcase/></Screen>}
