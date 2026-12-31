'use client'
import { useSyncExternalStore } from 'react'
import { Header } from '@/components/brand'
import { useApp } from '@/components/providers'
import { Stage } from '@/components/stage'
import { Card } from '@/components/ui'
import { loadSet, type SavedSet } from '@/lib/domain/offline'

const none: SavedSet[] = []
let cache: SavedSet[] | undefined

function readSets(): SavedSet[] {
  cache ??= (() => {
    const user = window.localStorage.getItem('riffdays.user')
    if (!user) return none
    return Object.keys(window.localStorage)
      .filter((k) => k.startsWith('riffdays.set.'))
      .flatMap((k) => loadSet(window.localStorage, k.slice('riffdays.set.'.length), user) ?? [])
  })()
  return cache
}

export default function Offline() {
  const { t } = useApp()
  const sets = useSyncExternalStore(() => () => {}, readSets, () => none)
  return (
    <>
      <Header />
      <main>
        <h1>{t('offlineTitle')}</h1>
        {!sets.length && <p className="muted">{t('offlineNone')}</p>}
        {sets.map((set) => <Card key={set.eventId} title={set.title}><Stage items={set.items} /></Card>)}
      </main>
    </>
  )
}
