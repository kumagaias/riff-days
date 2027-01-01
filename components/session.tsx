'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { backend } from '@/lib/backend'
import { clearSets } from '@/lib/domain/offline'
import type { Key } from '@/lib/i18n/dictionary'
import type { Profile } from '@/lib/types'
import { Header } from './brand'
import { must, useLoad } from './data'
import { useApp } from './providers'
import { Loading } from './ui'

type Session = { profile: Profile; reloadProfile: () => void; signOut: () => Promise<void> }
const Context = createContext<Session | null>(null)
export const useSession = () => useContext(Context)!

// "More" stands in for the extra entries on a phone, where the bar has no room for them.
const NAV: { href: string; key: Key; path: string; only?: 'wide' | 'narrow' }[] = [
  { href: '/app', key: 'home', path: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z' },
  { href: '/app/calendar', key: 'calendar', path: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4' },
  { href: '/app/bands', key: 'bands', path: 'M8 11a3 3 0 100-6 3 3 0 000 6zM2 20c0-4 3-6 6-6s6 2 6 6M17 11a3 3 0 100-6M16 14c3 0 6 2 6 6' },
  { href: '/discover', key: 'discover', path: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4' },
  { href: '/app/more', key: 'more', path: 'M4 6h16M4 12h16M4 18h16', only: 'narrow' },
  { href: '/app/music', key: 'personalSongs', only: 'wide', path: 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z' },
  { href: '/app/studios', key: 'studios', only: 'wide', path: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3' },
  { href: '/app/tools/tuner', key: 'tuner', only: 'wide', path: 'M4 14a8 8 0 0116 0M12 14l4-5M4 18h16' },
  { href: '/app/tools/metronome', key: 'metronome', only: 'wide', path: 'M9 3h6l3 18H6zM12 15l5-9M7 16h10' },
  { href: '/app/settings', key: 'settings', only: 'wide', path: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4' },
]

async function loadProfile(): Promise<Profile | null> {
  const db = backend()
  const { data } = await db.auth.getSession()
  const user = data.session?.user
  if (!user) return null
  const found = await must<Profile | null>(db.from('profiles').select('*').eq('id', user.id).maybeSingle())
  if (!found) {
    // Ignore duplicates: two tabs or a re-run effect may both see a first visit.
    await must(db.from('profiles').upsert({
      id: user.id,
      display_name: (user.name || 'member').slice(0, 60),
      locale: navigator.language.startsWith('ja') ? 'ja' : 'en',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }, { onConflict: 'id', ignoreDuplicates: true }))
  }
  const profile = found ?? await must<Profile>(db.from('profiles').select('*').eq('id', user.id).single())
  window.localStorage.setItem('riffdays.user', profile.id)
  return profile
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t, fail, setLocale } = useApp()
  const router = useRouter()
  const path = usePathname()
  const { data, error, reload } = useLoad(loadProfile, [])

  useEffect(() => { if (data === null) router.replace(`/auth?next=${encodeURIComponent(path)}`) }, [data, path, router])
  useEffect(() => { if (error) fail(error) }, [error, fail])
  const locale = data?.locale
  // The profile sets the language on a new device; a later header toggle wins.
  useEffect(() => { if (locale && !window.localStorage.getItem('riffdays.locale')) setLocale(locale) }, [locale, setLocale])

  async function signOut() {
    await backend().auth.signOut()
    clearSets(window.localStorage)
    window.location.assign('/')
  }

  return (
    <div className="shell">
      <Header account="/app/settings" />
      <nav className="nav" aria-label="riffdays">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} className={item.only} aria-current={(item.href === '/app' ? path === item.href : path.startsWith(item.href)) ? 'page' : undefined}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.path} /></svg>
            {t(item.key)}
          </Link>
        ))}
      </nav>
      <main>
        {data ? <Context.Provider value={{ profile: data, reloadProfile: reload, signOut }}>{children}</Context.Provider> : <Loading label={t('loading')} />}
      </main>
    </div>
  )
}
