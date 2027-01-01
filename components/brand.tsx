'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { backend } from '@/lib/backend'
import { AuthForm } from './auth-form'
import { CountrySelect } from './country'
import { useLoad } from './data'
import { Dialog } from './dialog'
import { useApp } from './providers'
import { Button } from './ui'

/** `account` is where "My page" goes: the bands on public pages, settings inside the app. */
export function Header({ account = '/app' }: { account?: string }) {
  const { t } = useApp()
  const path = usePathname()
  // Undefined while checking, so the sign-in button does not flash for members.
  const user = useLoad(async () => (await backend().auth.getSession()).data.session?.user ?? null, [])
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
        {([['/new', 'areaPlay'], ['/studios', 'studios'], ['/discover', 'discover']] as const).map(([href, key]) => (
          <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>{t(key)}</Link>
        ))}
      </nav>
      <div className="row">
        <CountrySelect />
        {user.data === null && <Button onClick={() => setAfter(path === '/' || path === '/auth' ? '/app' : path)}>{t('signIn')}</Button>}
        {user.data && <Link className="btn primary" href={account}>{t('myPage')}</Link>}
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
