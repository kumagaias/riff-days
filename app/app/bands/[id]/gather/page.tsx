'use client'
import Link from 'next/link'
import { useBand } from '@/components/band'
import { ShowPicker } from '@/components/catalog'
import { must, useLoad } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { List, Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { Button, Card } from '@/components/ui'
import { backend } from '@/lib/backend'
import { formatDateTime, zonedToUtc } from '@/lib/domain/time'

type Shared = { event_id: string; title: string; start_date: string | null; name: string; state: 'interested' | 'going' | 'attending' }
type Gather = { id: string; title: string; meeting_place: string; starts_at: string | null }

export default function BandGather() {
  const { band } = useBand()
  const { profile } = useSession()
  const { t, locale, fail } = useApp()
  const shared = useLoad(() => must<Shared[]>(backend().rpc('band_interests', { p_band: band.id })), [band.id])
  const gathers = useLoad(() => must<Gather[]>(backend().from('gathers').select('id, title, meeting_place, starts_at').eq('band_id', band.id).order('created_at', { ascending: false }).limit(30)), [band.id])

  async function create(values: { title: string; event_id?: string; meeting_place?: string; starts_at?: string; ends_at?: string; note?: string }) {
    try { await must(backend().from('gathers').insert({ band_id: band.id, ...values })); gathers.reload() } catch (error) { fail(error); return false }
  }
  async function submit(v: Values) {
    const starts_at = v.start ? zonedToUtc(String(v.start), profile.timezone) : undefined
    const ends_at = v.end ? zonedToUtc(String(v.end), profile.timezone) : undefined
    if (Boolean(starts_at) !== Boolean(ends_at) || (starts_at && ends_at! <= starts_at)) { fail({ code: '23514' }); return false }
    return create({ title: String(v.title).trim(), meeting_place: String(v.place), starts_at, ends_at, note: String(v.note) })
  }

  return (
    <>
      <Card title={t('bandInterests')}>
        <Link href="/discover">{t('findShows')}</Link>
        <Loaded state={shared}>
          {(rows) => {
            const events = [...new Map(rows.map((r) => [r.event_id, r])).values()]
            return (
              <ul className="list">
                {events.map((e) => (
                  <li key={e.event_id}>
                    <span><strong>{e.title}</strong> <span className="muted">{e.start_date}</span><br />
                      <span className="muted">{(['attending', 'going', 'interested'] as const).flatMap((s) => {
                        const who = rows.filter((r) => r.event_id === e.event_id && r.state === s)
                        return who.length ? [`${t(s)} ${who.length}${t('people')}: ${who.map((r) => r.name).join(', ')}`] : []
                      }).join(' / ')}</span></span>
                    <span className="row">
                      <Link className="btn ghost" href={`/app/bands/${band.id}/fest/${e.event_id}`}>{t('festPlan')}</Link>
                      <Button onClick={() => create({ title: e.title, event_id: e.event_id })}>{t('newGather')}</Button>
                    </span>
                  </li>
                ))}
                {!events.length && <li className="muted">{t('empty')}</li>}
              </ul>
            )
          }}
        </Loaded>
        <details>
          <summary>{t('festOther')}</summary>
          <ShowPicker action={(e) => <Link className="btn ghost" href={`/app/bands/${band.id}/fest/${e.id}`}>{t('festPlan')}</Link>} />
        </details>
      </Card>
      <Card title={t('gather')}>
        <Loaded state={gathers}>
          {(rows) => <List items={rows} row={(g) => (
            <>
              <span><strong>{g.title}</strong><br /><span className="muted">{[g.starts_at && formatDateTime(g.starts_at, locale, profile.timezone), g.meeting_place].filter(Boolean).join(' ・ ')}</span></span>
              <Link className="btn ghost" href={`/app/gather/${g.id}`}>{t('open')}</Link>
            </>
          )} />}
        </Loaded>
        <details>
          <summary>{t('newGather')}</summary>
          <RecordForm reset submit={t('create')} onSubmit={submit} fields={[
            { name: 'title', label: t('gatherTitle'), required: true, max: 160 },
            { name: 'place', label: t('meetingPlace'), max: 120 },
            { name: 'start', label: t('meetAt'), type: 'datetime-local' },
            { name: 'end', label: t('until'), type: 'datetime-local' },
            { name: 'note', label: t('gatherNote'), type: 'textarea', max: 1000 },
          ]} />
        </details>
      </Card>
    </>
  )
}
