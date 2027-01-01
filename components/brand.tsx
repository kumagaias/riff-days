'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRef, useState } from 'react'
import { backend } from '@/lib/backend'
import { AuthForm } from './auth-form'
import { CountrySelect } from './country'
import { useLoad } from './data'
import { Dialog } from './dialog'
import { useDismiss } from './dismiss'
import { useApp } from './providers'
import { Button } from './ui'

export function Header({ children }: { children?: React.ReactNode }) {
  const { t, locale, setLocale } = useApp()
  const path = usePathname()
  // Undefined while checking, so the sign-in button does not flash for members.
  const user = useLoad(async () => (await backend().auth.getSession()).data.session?.user ?? null, [])
  const menu = useRef<HTMLDetailsElement>(null)
  useDismiss(menu, () => { if (menu.current) menu.current.open = false })
  // Where to go after signing in from the dialog; null while it is closed.
  const [after, setAfter] = useState<string | null>(null)
  // A full load, so every part of the page reads the new session.
  const signedIn = () => (after && after !== path ? window.location.assign(after) : window.location.reload())
  return (
    <>
    <header className="header">
      <Link href="/" className="brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" width={28} height={28} />riffdays
      </Link>
      <nav className="links" aria-label={t('areaPlay')}>
        {([['/new', 'areaPlay'], ['/studios', 'studios'], ['/discover', 'discover'], ['/app', 'myBands']] as const).map(([href, key]) => (
          <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}
            onClick={(e) => { if (href === '/app' && user.data === null) { e.preventDefault(); setAfter('/app') } }}>{t(key)}</Link>
        ))}
      </nav>
      <div className="row">
        <CountrySelect />
        {user.data === null && <Button onClick={() => setAfter(path === '/' || path === '/auth' ? '/app' : path)}>{t('signIn')}</Button>}
        {/* Keyed by path so that following a link closes it. */}
        <details key={path} ref={menu} className="menu">
          <summary className="btn ghost" aria-label={t('menu')}>☰</summary>
          <div>
            <p className="muted">{t('language')}</p>
            <div className="row">
              {(['ja', 'en'] as const).map((l) => <Button key={l} variant="ghost" lang={l} aria-pressed={locale === l} onClick={() => setLocale(l)}>{l === 'ja' ? '日本語' : 'English'}</Button>)}
            </div>
            {user.data && <Link href="/app/settings">{t('settings')}</Link>}
            <Link href="/privacy">{t('privacy')}</Link>
            {children}
          </div>
        </details>
      </div>
    </header>
    {after !== null && (
      <Dialog label={t('signIn')} onClose={() => setAfter(null)}>
        <button type="button" className="dialog-close" aria-label={t('cancel')} onClick={() => setAfter(null)}>×</button>
        <AuthForm heading="h2" onSignedIn={signedIn} />
      </Dialog>
    )}
    </>
  )
}
