'use client'
import Link from 'next/link'
import { useApp } from './providers'
import { Button } from './ui'

export function Header({ children }: { children?: React.ReactNode }) {
  const { locale, setLocale } = useApp()
  return (
    <header className="header">
      <Link href="/" className="brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" width={28} height={28} />riffdays
      </Link>
      <div className="row">
        {children}
        <Button variant="ghost" onClick={() => setLocale(locale === 'ja' ? 'en' : 'ja')} lang={locale === 'ja' ? 'en' : 'ja'}>
          {locale === 'ja' ? 'English' : '日本語'}
        </Button>
      </div>
    </header>
  )
}
