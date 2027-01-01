'use client'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { must, useLoad } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { Button, Card } from '@/components/ui'
import { backend } from '@/lib/backend'
import { bestSlot, tally, type Availability, type Vote } from '@/lib/domain/poll'
import { dayPart } from '@/lib/domain/day-part'
import { formatDateTime, overlaps, zonedToUtc } from '@/lib/domain/time'
import { agenda, eventHref, myBands } from '@/lib/queries'
import type { Poll, Slot } from '@/lib/types'

export default function PollPage() {
  const { id } = useParams<{ id: string }>()
  const { t, locale, fail } = useApp()
  const { profile } = useSession()
  const router = useRouter()
  const state = useLoad(async () => {
    const poll = await must<Poll & { poll_slots: (Slot & { poll_votes: (Vote & { user_id: string })[] })[] }>(
      backend().from('polls').select('*, poll_slots(*, poll_votes(*))').eq('id', id).single())
    const [plans, bands] = await Promise.all([agenda(new Date().toISOString()), myBands(profile.id)])
    const role = bands.find((b) => b.id === poll.band_id)?.role
    return { poll, busy: [...plans.events, ...plans.personal], admin: role === 'owner' || role === 'admin' }
  }, [id])

  async function run(action: () => Promise<unknown>) {
    try { await action(); state.reload() } catch (error) { fail(error) }
  }
  const vote = (slotId: string, availability: Availability) => run(() => must(backend().from('poll_votes')
    .upsert({ slot_id: slotId, user_id: profile.id, availability }, { onConflict: 'slot_id,user_id' })))

  async function addSlot(v: Values) {
    await run(() => must(backend().from('poll_slots').insert({
      poll_id: id, place: String(v.place),
      starts_at: zonedToUtc(String(v.start), profile.timezone), ends_at: zonedToUtc(String(v.end), profile.timezone),
    })))
  }
  async function confirmSlot(slotId: string, type: string) {
    try {
      const eventId = await must<string>(backend().rpc('confirm_poll', { p_poll: id, p_slot: slotId }))
      router.push(eventHref({ id: eventId, type }))
    } catch (error) { fail(error); state.reload() }
  }

  return (
    <Loaded state={state}>
      {({ poll, busy, admin }) => {
        const slots = [...poll.poll_slots].sort((a, b) => a.starts_at.localeCompare(b.starts_at))
        const tallies = tally(slots.map((s) => s.id), slots.flatMap((s) => s.poll_votes.map((v) => ({ ...v, slot_id: s.id }))))
        const best = bestSlot(tallies)
        return (
          <>
            <h1>{poll.title}</h1>
            <Link href={`/app/bands/${poll.band_id}/rehearsals`}>← {t('polls')}</Link>
            {poll.status === 'CONFIRMED' && poll.event_id && (
              <p className="good">{t('confirmedPoll')} <Link href={eventHref({ id: poll.event_id, type: poll.event_type })}>{t('overview')}</Link></p>
            )}
            {slots.map((s, i) => {
              const count = tallies[i]!
              const mine = s.poll_votes.find((v) => v.user_id === profile.id)?.availability
              return (
                <Card key={s.id} title={formatDateTime(s.starts_at, locale, profile.timezone)}
                  action={best === s.id ? <span className="good">★ {t('best')}</span> : undefined}>
                  <p className="muted">{dayPart(s.starts_at, s.ends_at, profile.timezone) !== 'dateOnly' && `〜 ${formatDateTime(s.ends_at, locale, profile.timezone)}`} {s.place}</p>
                  <p>{t('yes')} {count.yes} ・ {t('maybe')} {count.maybe} ・ {t('no')} {count.no}</p>
                  {busy.some((b) => overlaps(b, s)) && <p className="warn">⚠ {t('conflict')}</p>}
                  {poll.status === 'OPEN' && (
                    <div className="row">
                      {(['yes', 'maybe', 'no'] as const).map((a) => (
                        <Button key={a} variant="ghost" aria-pressed={mine === a} onClick={() => vote(s.id, a)}>{t(a)}</Button>
                      ))}
                      {admin && <Button onClick={() => confirmSlot(s.id, poll.event_type)}>{t('confirmSlot')}</Button>}
                    </div>
                  )}
                </Card>
              )
            })}
            {poll.status === 'OPEN' && (
              <Card title={t('addSlot')}>
                <RecordForm reset submit={t('add')} onSubmit={addSlot} fields={[
                  { name: 'start', label: t('start'), type: 'datetime-local', required: true },
                  { name: 'end', label: t('end'), type: 'datetime-local', required: true },
                  { name: 'place', label: t('place'), max: 120 },
                ]} />
              </Card>
            )}
          </>
        )
      }}
    </Loaded>
  )
}
