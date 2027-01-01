'use client'
import { backend } from '@/lib/backend'
import type { MyBand } from '@/lib/queries'
import { must, useLoad } from './data'
import { useApp } from './providers'
import { Button } from './ui'

type Row = { state: 'interested' | 'going' | 'attending'; interest_shares: { band_id: string }[] }

/** Private by default; sharing is a separate, reversible choice per band. */
export function Interest({ eventId, bands }: { eventId: string; bands: MyBand[] }) {
  const { t, fail } = useApp()
  const state = useLoad(() => must<Row | null>(backend().from('interests').select('state, interest_shares(band_id)').eq('event_id', eventId).maybeSingle()), [eventId])
  const mine = state.data

  async function run(action: () => Promise<unknown>) {
    try { await action(); state.reload() } catch (error) { fail(error) }
  }
  const set = (next: Row['state']) => run(async () => {
    const db = backend()
    if (mine?.state === next) await must(db.from('interests').delete().eq('event_id', eventId))
    else if (mine) await must(db.from('interests').update({ state: next }).eq('event_id', eventId))
    else await must(db.from('interests').insert({ event_id: eventId, state: next }))
  })
  const share = (band: string, on: boolean) => run(() => must(on
    ? backend().from('interest_shares').insert({ event_id: eventId, band_id: band })
    : backend().from('interest_shares').delete().eq('event_id', eventId).eq('band_id', band)))

  return (
    <span className="row">
      {(['interested', 'going', 'attending'] as const).map((s) => (
        <Button key={s} variant="ghost" aria-pressed={mine?.state === s} onClick={() => set(s)}>{t(s)}</Button>
      ))}
      {mine && bands.map((b) => {
        const on = mine.interest_shares.some((x) => x.band_id === b.id)
        return <Button key={b.id} variant="ghost" aria-pressed={on} onClick={() => share(b.id, !on)}>{t('shareBand')}: {b.name}</Button>
      })}
      {mine && <small className="muted">{t('privateNote')}</small>}
    </span>
  )
}
