import type { Metadata, Viewport } from 'next'
import { Noto_Sans_JP } from 'next/font/google'
import type { ReactNode } from 'react'
import { Providers } from '@/components/providers'
import { Site } from '@/components/site'
import { firstPaint } from '@/lib/i18n/first-paint'
import './globals.css'

// Downloaded at build time and served from this site.
const display = Noto_Sans_JP({ subsets: ['latin'], weight: ['800', '900'], variable: '--font-display' })

export const metadata: Metadata = {
  title: { default: 'riffdays', template: '%s | riffdays' },
  description: '次のスタジオまで、リンク1本。日程・スタジオ・曲決め・録音を一か所に。One link to your next rehearsal.',
  icons: { icon: '/icon.svg' },
}
export const viewport: Viewport = { themeColor: '#171b1a', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja" className={display.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: firstPaint }} /></head>
      <body><Providers><Site>{children}</Site></Providers></body>
    </html>
  )
}
