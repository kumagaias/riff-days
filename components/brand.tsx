'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { backend } from '@/lib/backend'
import { AuthForm } from './auth-form'
import { useLoad } from './data'
import { Dialog } from './dialog'
import { useApp } from './providers'
import { Button } from './ui'

export function Header({ children }: { children?: React.ReactNode }) {
  const { t, locale, setLocale } = useApp()
  const path = usePathname()
  // Undefined while checking, so the sign-in button does not flash for members.
  const user = useLoad(async () => (await backend().auth.getSession()).data.session?.user ?? null, [])
  const [signingIn, setSigningIn] = useState(false)
  // A full load, so every part of the page reads the new session.
  const signedIn = () => (path === '/' || path === '/auth' ? window.location.assign('/app') : window.location.reload())
  return (
    <>
    <header className="header">
      <Link href="/" className="brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" width={28} height={28} />riffdays
      </Link>
      <nav className="links" aria-label={t('areaPlay')}>
        {([['/new', 'areaPlay'], ['/studios', 'studios'], ['/discover', 'discover'], ['/app', 'myBands']] as const).map(([href, key]) => (
          <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>{t(key)}</Link>
        ))}
      </nav>
      <div className="row">
        {user.data === null && <Button onClick={() => setSigningIn(true)}>{t('signIn')}</Button>}
        {/* Keyed by path so that following a link closes it. */}
        <details key={path} className="menu">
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
    {signingIn && (
      <Dialog label={t('signIn')} onClose={() => setSigningIn(false)}>
        <button type="button" className="dialog-close" aria-label={t('cancel')} onClick={() => setSigningIn(false)}>×</button>
        <AuthForm heading="h2" onSignedIn={signedIn} />
      </Dialog>
    )}
    </>
  )
}
