'use client'
import Link from 'next/link'
import { useParams, usePathname } from 'next/navigation'
import { createContext, useContext, type ReactNode } from 'react'
import { backend } from '@/lib/backend'
import type { Key } from '@/lib/i18n/dictionary'
import type { Band, Role } from '@/lib/types'
import { must, useLoad } from './data'
import { Loaded } from './list'
import { useApp } from './providers'
import { useSession } from './session'

type BandState = { band: Band; role: Role; admin: boolean; reload: () => void }
const Context = createContext<BandState | null>(null)
export const useBand = () => useContext(Context)!

const TABS: { path: string; key: Key }[] = [
  { path: '', key: 'nextSession' }, { path: '/lives', key: 'lives' }, { path: '/gather', key: 'gather' }, { path: '/songs', key: 'songs' },
  { path: '/members', key: 'members' }, { path: '/rehearsals', key: 'sessionHistory' }, { path: '/about', key: 'overview' }, { path: '/website', key: 'website' },
]

export function BandRoom({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>()
  const { t } = useApp()
  const { profile } = useSession()
  const path = usePathname()
  const state = useLoad(async () => {
    const row = await must<{ role: Role; bands: Band }>(
      backend().from('band_members').select('role, bands(*)').eq('band_id', id).eq('user_id', profile.id).single())
    return row
  }, [id, profile.id])
  return (
    <Loaded state={state}>
      {({ role, bands }) => (
        <Context.Provider value={{ band: bands, role, admin: role === 'owner' || role === 'admin', reload: state.reload }}>
          <h1>{bands.name}</h1>
          <nav className="tabs" aria-label={bands.name}>
            {TABS.map((tab) => (
              <Link key={tab.key} href={`/app/bands/${id}${tab.path}`} aria-current={path === `/app/bands/${id}${tab.path}` ? 'page' : undefined}>{t(tab.key)}</Link>
            ))}
          </nav>
          {children}
        </Context.Provider>
      )}
    </Loaded>
  )
}
