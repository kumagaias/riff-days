'use client'
import { backend } from '@/lib/backend'
import type { BoardData } from '@/lib/domain/board'
import { safeUrl } from '@/lib/domain/url'
import { must, useLoad } from '../data'
import { RecordForm, type Values } from '../form'
import { List, Loaded } from '../list'
import { useApp } from '../providers'
import { Button } from '../ui'

type BandStudio = { id: string; name: string; station: string; url: string; note: string }

/** The band's usual studios: book on the official page, then record it here. No availability search. */
export function StudioPicker({ bandId, next, admin, onChange }: { bandId: string; next: BoardData['next']; admin: boolean; onChange: () => void }) {
  const { t, fail, confirm } = useApp()
  const state = useLoad(() => must<BandStudio[]>(backend().from('band_studios').select('*').eq('band_id', bandId).order('name')), [bandId])

  async function run(action: () => PromiseLike<{ data: unknown; error: unknown }>, after: () => void) {
    try { await must(action()); after() } catch (error) { fail(error); return false }
  }
  const book = (s: BandStudio, reservation_status: 'REQUESTED' | 'BOOKED') => run(() => backend().from('events')
    .update({ venue_name: s.name, venue_url: s.url || null, reservation_status }).eq('id', next!.id), onChange)

  async function add(v: Values) {
    const url = v.url ? safeUrl(String(v.url)) : ''
    if (url === null) { fail({ code: '23514' }); return false }
    return run(() => backend().from('band_studios').insert({ band_id: bandId, name: String(v.name).trim(), station: String(v.station), url }), state.reload)
  }

  return (
    <>
      <Loaded state={state}>
        {(studios) => (
          <List items={studios} row={(s) => (
            <>
              <span>{s.name} <span className="muted">{s.station}</span></span>
              <span className="row">
                {s.url && <a className="btn ghost" href={s.url} target="_blank" rel="noopener noreferrer">{t('booking')}</a>}
                {admin && next && <Button onClick={() => book(s, 'BOOKED')}>{t('bookedHere')}</Button>}
                <Button variant="ghost" onClick={async () => { if (await confirm(t('confirmRemove'))) await run(() => backend().from('band_studios').delete().eq('id', s.id), state.reload) }}>{t('remove')}</Button>
              </span>
            </>
          )} />
        )}
      </Loaded>
      <details>
        <summary>{t('addStudio')}</summary>
        <RecordForm reset submit={t('add')} onSubmit={add} fields={[
          { name: 'name', label: t('studio'), required: true, max: 80 },
          { name: 'station', label: t('station'), max: 80 },
          { name: 'url', label: t('booking'), type: 'url', max: 500 },
        ]} />
      </details>
    </>
  )
}
