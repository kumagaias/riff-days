import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { Providers } from '@/components/providers'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'riffdays', template: '%s | riffdays' },
  description: "Your band's extra member. 社会人バンドのための、もうひとりのメンバー。",
  icons: { icon: '/icon.svg' },
}
export const viewport: Viewport = { themeColor: '#12141c', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body><Providers>{children}</Providers></body>
    </html>
  )
}
