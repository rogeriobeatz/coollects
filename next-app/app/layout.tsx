import '@/components/wallpaper-studio.css'
import {WallpaperNotice} from '@/components/wallpaper-notice'
import type { Metadata, Viewport } from 'next'
import {Journey} from '@/components/journey'
import { PwaRegister } from '@/components/pwa-register'
import { PushOnboarding } from '@/components/push-onboarding'
import { ItemPresentationProvider } from '@/components/item-presentation-provider'
import {CaptureProvider} from '@/components/capture-provider'
import './globals.css'
import './item-cards.css'
import './social.css'
import './capture.css'
import './motion.css'

// Absolute base for link previews; on Vercel the production URL is used automatically.
const siteUrl=process.env.NEXT_PUBLIC_SITE_URL

export const metadata: Metadata = {
 metadataBase: siteUrl ? new URL(siteUrl) : undefined,
 title: { default: 'Você coleciona. O Coollects organiza.', template: '%s | Coollects' },
 description: 'Organize suas miniaturas, conte a história de cada peça e descubra outros colecionadores no Coollects.',
 applicationName: 'Coollects',
 manifest: '/manifest.webmanifest',
 icons: {
  icon: [
   { url: '/brand/icon-192.png?v=2', sizes: '192x192', type: 'image/png' },
   { url: '/brand/icon-512.png?v=2', sizes: '512x512', type: 'image/png' }
  ],
  apple: [{ url: '/brand/icon-180.png?v=2', sizes: '180x180', type: 'image/png' }]
 },
 appleWebApp: { capable: true, title: 'Coollects', statusBarStyle: 'black-translucent' }
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#6125BF' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
 return <html lang="pt-BR" data-scroll-behavior="smooth"><head><meta name="apple-mobile-web-app-capable" content="yes" /></head><body><ItemPresentationProvider><Journey><CaptureProvider>{children}</CaptureProvider></Journey></ItemPresentationProvider><WallpaperNotice/><PwaRegister/><PushOnboarding/></body></html>
}
