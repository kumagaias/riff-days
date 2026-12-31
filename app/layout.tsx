import type { Metadata, Viewport } from 'next'
import { Barlow_Condensed } from 'next/font/google'
import type { ReactNode } from 'react'
import { Providers } from '@/components/providers'
import './globals.css'

// Downloaded at build time and served from this site.
const display = Barlow_Condensed({ subsets: ['latin'], weight: ['800'], variable: '--font-display' })

export const metadata: Metadata = {
  title: { default: 'riffdays', template: '%s | riffdays' },
  description: '次のスタジオまで、リンク1本。日程・スタジオ・曲決め・録音を一か所に。One link to your next rehearsal.',
  icons: { icon: '/icon.svg' },
}
export const viewport: Viewport = { themeColor: '#f1ecdf', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja" className={display.variable}>
      <body><Providers>{children}</Providers></body>
    </html>
  )
}
