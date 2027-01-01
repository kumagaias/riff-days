'use client'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { useBand } from '@/components/band'
import { must, useLoad } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { Loaded } from '@/components/list'
import { ExternalLink } from '@/components/plan'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { Chips } from '@/components/search'
import { Button, Card } from '@/components/ui'
import { backend } from '@/lib/backend'
import { clashing, freeTime } from '@/lib/domain/fest'
import { members } from '@/lib/queries'

type Festival = { id: string; title: string; start_date: string; end_date: string | null; official_url: string }
type Act = { id: string; day: string; starts: string; ends: string; artist: string; stage: string; created_by: string | null; fest_wants: { user_id: string }[] }

const clock = (time: string) => time.slice(0, 5)

/** One festival, planned by the band: who sees what, what clashes, and when to meet. */
export default function FestDay() {
  const { band, admin } = useBand()
  const { profile } = useSession()
  const { event } = useParams<{ event: string }>()
  const { t, locale, fail, confirm } = useApp()
  const [picked, setDay] = useState('')
  const state = useLoad(async () => {
    const db = backend()
    const [festival, acts, people] = await Promise.all([
      must<Festival>(db.from('discovery_events').select('*').eq('id', event).single()),
      must<Act[]>(db.from('fest_acts').select('*, fest_wants(user_id)').eq('band_id', band.id).eq('event_id', event).order('day').order('starts').limit(200)),
      members(band.id),
    ])
    return { festival, acts, people }
  }, [event, band.id])

  async function run(action: () => Promise<unknown>) {
    try { await action(); state.reload() } catch (error) { fail(error); return false }
  }
  const dayName = (date: string) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short', day: 'numeric', weekday: 'short' }).format(new Date(`${date}T00:00:00Z`))

  return (
    <Loaded state={state}>
      {({ festival, acts, people }) => {
        const end = festival.end_date ?? festival.start_date
        const days = [...new Set(acts.map((a) => a.day))]
        const day = days.includes(picked) ? picked : days[0] ?? ''
        const today = acts.filter((a) => a.day === day)
        const wants = (user: string) => today.filter((a) => a.fest_wants.some((w) => w.user_id === user))
        const clashes = people.map((p) => ({ ...p, acts: wants(p.user_id), hit: clashing(wants(p.user_id)) }))
        const mine = clashes.find((p) => p.user_id === profile.id)?.hit ?? new Set<string>()
        const names = (a: Act) => people.filter((p) => a.fest_wants.some((w) => w.user_id === p.user_id)).map((p) => p.profiles?.display_name)
        // Only current members count: a former member's choices no longer hold anyone up.
        const gaps = freeTime(today, today.filter((a) => names(a).length > 0))

        async function add(v: Values) {
          if (String(v.ends) <= String(v.starts)) { fail({ code: '23514' }); return false }
          return run(async () => {
            await must(backend().from('fest_acts').insert({ band_id: band.id, event_id: event, day: String(v.day), starts: String(v.starts), ends: String(v.ends), artist: String(v.artist).trim(), stage: String(v.stage).trim() }))
            setDay(String(v.day))
          })
        }
        return (
          <>
            <h2>{festival.title}</h2>
            <p className="muted">{t('festNote')} <ExternalLink href={festival.official_url}>{t('officialPage')}</ExternalLink> ・ <Link href={`/app/bands/${band.id}/gather`}>{t('gather')}</Link></p>
            {days.length > 1 && <Chips label={t('festDayLabel')} value={day} onChange={setDay} options={days.map((d) => ({ value: d, label: dayName(d) }))} />}
            {day && (
              <div className="notice">
                <strong>{dayName(day)} ・ {t('freeAll')}</strong><br />
                {gaps.length ? gaps.map((g) => `${clock(g.starts)}–${clock(g.ends)}`).join(' / ') : t('noFree')}
                {clashes.filter((p) => p.hit.size).map((p) => (
                  <p key={p.user_id} className="warn">⚠ {p.profiles?.display_name}: {p.acts.filter((a) => p.hit.has(a.id)).map((a) => `${clock(a.starts)} ${a.artist}`).join(' ⇔ ')}</p>
                ))}
              </div>
            )}
            <ul className="events">
              {today.map((a) => {
                const wanted = a.fest_wants.some((w) => w.user_id === profile.id)
                return (
                  <li key={a.id} className="event-card">
                    <div className="event-date"><b>{clock(a.starts)}</b><span>〜{clock(a.ends)}</span></div>
                    <div className="event-body">
                      <h2>{a.artist}</h2>
                      <p className="muted">{[a.stage, names(a).join(', ')].filter(Boolean).join(' ・ ')}</p>
                      {mine.has(a.id) && <p className="warn">⚠ {t('conflict')}</p>}
                      <div className="row">
                        <Button variant="ghost" aria-pressed={wanted} aria-label={`${a.artist} ${t('wantSee')}`} onClick={() => run(() => must(wanted
                          ? backend().from('fest_wants').delete().eq('act_id', a.id).eq('user_id', profile.id)
                          : backend().from('fest_wants').insert({ act_id: a.id })))}>{t('wantSee')}</Button>
                        {(admin || a.created_by === profile.id) && <Button variant="ghost" aria-label={`${a.artist} ${t('remove')}`} onClick={async () => { if (await confirm(t('confirmRemove'))) await run(() => must(backend().from('fest_acts').delete().eq('id', a.id))) }}>{t('remove')}</Button>}
                      </div>
                    </div>
                  </li>
                )
              })}
              {!today.length && <li className="muted">{t('noActs')}</li>}
            </ul>
            <Card title={t('addAct')}>
              <RecordForm reset submit={t('add')} onSubmit={add} initial={{ day: day || festival.start_date }} fields={[
                { name: 'artist', label: t('actName'), required: true, max: 120 },
                { name: 'stage', label: t('stageName'), max: 60 },
                { name: 'day', label: `${t('festDayLabel')} (${festival.start_date}〜${end})`, type: 'date', required: true },
                { name: 'starts', label: t('actStarts'), type: 'time', required: true },
                { name: 'ends', label: t('actEnds'), type: 'time', required: true },
              ]} />
            </Card>
          </>
        )
      }}
    </Loaded>
  )
}
