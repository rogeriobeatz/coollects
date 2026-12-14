import type {Metadata} from 'next'
import {AuthGate} from '@/components/auth-gate'
import {BannerAdmin} from '@/components/banner-admin'
export const metadata:Metadata={title:'Publicidade'}
export default function AdminAdsPage(){return <AuthGate>{userId=><BannerAdmin userId={userId}/>}</AuthGate>}
