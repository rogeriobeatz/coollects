import Link from 'next/link'
import {ArrowRight,Trophy} from 'lucide-react'

export function CommunitySpotlight(){
 return <Link className="ranking-banner" href="/explorar#ranking">
  <Trophy size={24} aria-hidden="true"/>
  <span>Saiba sua posição nos rankings</span>
  <ArrowRight size={19} aria-hidden="true"/>
 </Link>
}
