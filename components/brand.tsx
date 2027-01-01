'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useApp } from './providers'
import { Button } from './ui'

export function Header({ children }: { children?: React.ReactNode }) {
  const { t, locale, setLocale } = useApp()
  const path = usePathname()
  return (
    <header className="header">
      <Link href="/" className="brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" width={28} height={28} />riffdays
      </Link>
      <nav className="links" aria-label={t('areaPlay')}>
        {([['/new', 'areaPlay'], ['/discover', 'discover'], ['/studios', 'studios'], ['/app', 'myBands']] as const).map(([href, key]) => (
          <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>{t(key)}</Link>
        ))}
      </nav>
      <div className="row">
        {children}
        <Button variant="ghost" onClick={() => setLocale(locale === 'ja' ? 'en' : 'ja')} lang={locale === 'ja' ? 'en' : 'ja'}>
          {locale === 'ja' ? 'English' : '日本語'}
        </Button>
      </div>
    </header>
  )
}
