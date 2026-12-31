'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { backend } from '@/lib/backend'
import { formatDateTime, zonedToUtc } from '@/lib/domain/time'
import { safeUrl } from '@/lib/domain/url'
import { eventHref } from '@/lib/queries'
import type { BandEvent } from '@/lib/types'
import { useBand } from './band'
import { must, useLoad } from './data'
import { RecordForm, type Values } from './form'
import { List, Loaded } from './list'
import { useApp } from './providers'
import { useSession } from './session'
import { Card } from './ui'

export function EventList({ type }: { type: 'LIVE' | 'REHEARSAL' }) {
  const { t, locale, fail } = useApp()
  const { profile } = useSession()
  const { band, admin } = useBand()
  const router = useRouter()
  const live = type === 'LIVE'
  const state = useLoad(() => must<BandEvent[]>(backend().from('events').select('*').eq('band_id', band.id).eq('type', type).order('starts_at', { ascending: false }).limit(50)), [band.id, type])
  async function create(v: Values) {
    const venueUrl = v.venue_url ? safeUrl(String(v.venue_url)) : null
    if (v.venue_url && !venueUrl) { fail({ code: '23514' }); return false }
    try {
      const event = await must<BandEvent>(backend().from('events').insert({
        band_id: band.id, type, title: String(v.title), venue_name: String(v.venue), venue_url: venueUrl, time_zone: profile.timezone,
        starts_at: zonedToUtc(String(v.start), profile.timezone), ends_at: zonedToUtc(String(v.end), profile.timezone),
      }).select().single())
      router.push(eventHref(event))
    } catch (error) { fail(error); return false }
  }
  return (
    <>
      <Card title={t(live ? 'lives' : 'rehearsals')}>
        <Loaded state={state}>
          {(events) => <List items={events} row={(e) => (
            <><Link href={eventHref(e)}>{e.title}</Link><span className="muted">{formatDateTime(e.starts_at, locale, profile.timezone)} ・ {t(e.status)}</span></>
          )} />}
        </Loaded>
      </Card>
      {admin && (
        <Card title={t(live ? 'newLive' : 'newRehearsal')}>
          <RecordForm submit={t('create')} onSubmit={create} fields={[
            { name: 'title', label: t('title'), required: true, max: 120 },
            { name: 'start', label: t('start'), type: 'datetime-local', required: true },
            { name: 'end', label: t('end'), type: 'datetime-local', required: true },
            { name: 'venue', label: t(live ? 'venue' : 'place'), max: 120 },
            { name: 'venue_url', label: t('venueUrl'), type: 'url', max: 2048 },
          ]} />
        </Card>
      )}
    </>
  )
}
