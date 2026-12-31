'use client'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { backend } from '@/lib/backend'
import { formatDateTime, utcToZoned, zonedToUtc } from '@/lib/domain/time'
import { safeUrl } from '@/lib/domain/url'
import { members, myBands } from '@/lib/queries'
import type { BandEvent, Studio } from '@/lib/types'
import { AiDraft } from './ai'
import { must, useLoad } from './data'
import { RecordForm, type Field, type Values } from './form'
import { List, Loaded } from './list'
import { useApp } from './providers'
import { useSession } from './session'
import { Setlist } from './setlist'
import { Tasks } from './tasks'
import { Button, Card } from './ui'

export function EventDetail() {
  const { id } = useParams<{ id: string }>()
  const { t, locale, toast, fail, confirm } = useApp()
  const { profile } = useSession()
  const router = useRouter()
  const state = useLoad(async () => {
    const event = await must<BandEvent>(backend().from('events').select('*').eq('id', id).single())
    const [bands, studios, people, attendees] = await Promise.all([
      myBands(profile.id),
      must<Studio[]>(backend().from('studios').select('*').order('name').limit(100)),
      members(event.band_id),
      must<{ user_id: string }[]>(backend().from('event_attendees').select('user_id').eq('event_id', id)),
    ])
    const band = bands.find((b) => b.id === event.band_id)!
    return { event, band, studios, people, attendees, admin: band.role === 'owner' || band.role === 'admin' }
  }, [id])

  async function run(action: PromiseLike<{ data: unknown; error: unknown }>) {
    try { await must(action); toast('saved'); state.reload() } catch (error) { fail(error); return false }
  }

  return (
    <Loaded state={state}>
      {({ event, band, studios, people, attendees, admin }) => {
        const live = event.type === 'LIVE'
        const tz = profile.timezone
        const fields: Field[] = [
          { name: 'title', label: t('title'), required: true, max: 120 },
          { name: 'status', label: t('status'), type: 'select', options: (['DRAFT', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const).map((v) => ({ value: v, label: t(v) })) },
          { name: 'starts_at', label: t('start'), type: 'datetime-local', required: true },
          { name: 'ends_at', label: t('end'), type: 'datetime-local', required: true },
          { name: 'venue_name', label: t(live ? 'venue' : 'place'), max: 120 },
          { name: 'venue_url', label: t('venueUrl'), type: 'url', max: 2048 },
          ...(live
            ? [{ name: 'slot', label: t('slotLength'), type: 'number' as const }, { name: 'count_changeover', label: t('countChangeover'), type: 'checkbox' as const }]
            : [
              { name: 'studio_id', label: t('studio'), type: 'select' as const, options: [{ value: '', label: t('none') }, ...studios.map((s) => ({ value: s.id, label: s.name }))] },
              { name: 'room', label: t('room'), max: 60 },
              { name: 'reservation_status', label: t('reservation'), type: 'select' as const, options: (['NONE', 'REQUESTED', 'BOOKED', 'CANCELLED'] as const).map((v) => ({ value: v, label: t(v) })) },
              { name: 'reservation_ref', label: t('reservationRef'), max: 80 },
              { name: 'total_cost', label: t('cost'), type: 'number' as const },
            ]),
          { name: 'run_sheet', label: t('runSheet'), type: 'textarea', max: 4000 },
          { name: 'notes', label: t('notes'), type: 'textarea', max: 4000 },
          { name: 'review', label: t('review'), type: 'textarea', max: 4000 },
        ]
        const initial: Values = {
          ...Object.fromEntries(Object.entries(event).map(([k, v]) => [k, typeof v === 'boolean' ? v : String(v ?? '')])),
          starts_at: utcToZoned(event.starts_at, tz), ends_at: utcToZoned(event.ends_at, tz), slot: String(event.slot_seconds / 60),
        }
        async function save(v: Values) {
          if (event.status === 'COMPLETED' && !(await confirm(t('completedWarn')))) return false
          const venueUrl = v.venue_url ? safeUrl(String(v.venue_url)) : null
          if (v.venue_url && !venueUrl) { fail({ code: '23514' }); return false }
          const { slot, ...rest } = v
          return run(backend().from('events').update({
            ...rest, venue_url: venueUrl, starts_at: zonedToUtc(String(v.starts_at), tz), ends_at: zonedToUtc(String(v.ends_at), tz),
            ...(live ? { slot_seconds: Math.round(Number(slot) * 60) } : { studio_id: v.studio_id || null, total_cost: v.total_cost ? Number(v.total_cost) : null }),
          }).eq('id', id))
        }
        const studio = studios.find((s) => s.id === event.studio_id)
        const supports = people.filter((p) => p.role === 'support')
        return (
          <>
            <h1>{event.title}</h1>
            <Link href={`/app/bands/${event.band_id}/${live ? 'lives' : 'rehearsals'}`}>← {band.name}</Link>
            <p className="muted">
              {formatDateTime(event.starts_at, locale, tz)} – {formatDateTime(event.ends_at, locale, tz)} ・ {t(event.status)} ・ {event.venue_name}
              {event.venue_url && <> ・ <a href={safeUrl(event.venue_url) ?? '#'} target="_blank" rel="noopener noreferrer">{t('officialSite')}</a></>}
              {studio && <> ・ {studio.name}{studio.booking_url && <> ・ <a href={safeUrl(studio.booking_url) ?? '#'} target="_blank" rel="noopener noreferrer">{t('booking')}</a></>}</>}
            </p>
            <Setlist event={event} admin={admin} />
            {band.role !== 'support' && (
              <>
                {live && <AiDraft bandId={event.band_id} feature="mc" />}
                <Tasks bandId={event.band_id} eventId={event.id} />
              </>
            )}
            {admin && supports.length > 0 && (
              <Card title={t('attendees')}>
                <List items={supports} row={(p) => (
                  <label className="check">
                    <input type="checkbox" checked={attendees.some((a) => a.user_id === p.user_id)} onChange={(e) => run(e.target.checked
                      ? backend().from('event_attendees').insert({ event_id: id, user_id: p.user_id })
                      : backend().from('event_attendees').delete().eq('event_id', id).eq('user_id', p.user_id))} />
                    <span>{p.profiles?.display_name}</span>
                  </label>
                )} />
              </Card>
            )}
            {admin && (
              <>
                <Card title={t('edit')}><RecordForm key={event.id} fields={fields} initial={initial} submit={t('save')} onSubmit={save} /></Card>
                <div className="row">
                  <Button variant="danger" onClick={async () => {
                    if (!(await confirm(t('confirmRemove')))) return
                    try { await must(backend().from('events').delete().eq('id', id)); router.replace(`/app/bands/${event.band_id}`) } catch (error) { fail(error) }
                  }}>{t('deleteEvent')}</Button>
                </div>
              </>
            )}
          </>
        )
      }}
    </Loaded>
  )
}
