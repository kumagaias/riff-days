'use client'
import { useParams } from 'next/navigation'
import { must, useLoad } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { Loaded } from '@/components/list'
import { ExternalLink } from '@/components/plan'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { Button, Card, Select } from '@/components/ui'
import { backend } from '@/lib/backend'
import { mapSearch } from '@/lib/domain/links'
import { formatDateTime } from '@/lib/domain/time'
import { safeUrl } from '@/lib/domain/url'

const KINDS = ['lunch', 'cafe', 'meal', 'pub'] as const
const SEARCH = { lunch: ['ランチ', 'lunch'], cafe: ['カフェ', 'cafe'], meal: ['レストラン', 'restaurant'], pub: ['居酒屋', 'pub'] } as const
type Going = { user_id: string; attendance: 'yes' | 'maybe' | 'no'; ticket: 'none' | 'bought' | 'unknown'; profiles: { display_name: string } | null }
type Spot = { id: string; kind: (typeof KINDS)[number]; label: string; url: string; note: string; created_by: string; spot_votes: { user_id: string }[] }
type Gather = {
  id: string; title: string; meeting_place: string; starts_at: string | null; ends_at: string | null; note: string
  discovery_events: { venue: string; city: string; official_url: string } | null; gather_members: Going[]; spots: Spot[]
}

/** One get-together: who is coming, and where to eat afterwards. Band members only. */
export default function GatherPage() {
  const { id } = useParams<{ id: string }>()
  const { t, locale, fail, toast } = useApp()
  const { profile } = useSession()
  const state = useLoad(() => must<Gather | null>(backend().from('gathers')
    .select('*, discovery_events(venue, city, official_url), gather_members(user_id, attendance, ticket, profiles(display_name)), spots(*, spot_votes(user_id))')
    .eq('id', id).maybeSingle()), [id])

  async function run(action: () => Promise<unknown>) {
    try { await action(); state.reload() } catch (error) { fail(error); return false }
  }

  return (
    <Loaded state={state}>
      {(g) => {
        if (!g) return <p className="muted">{t('notFound')}</p>
        const me = g.gather_members.find((m) => m.user_id === profile.id)
        const answer = (change: Partial<Pick<Going, 'attendance' | 'ticket'>>) => run(() => must(backend().from('gather_members')
          .upsert({ gather_id: g.id, user_id: profile.id, attendance: me?.attendance ?? 'maybe', ticket: me?.ticket ?? 'unknown', ...change }, { onConflict: 'gather_id,user_id' })))
        const near = [g.discovery_events?.venue, g.discovery_events?.city].filter(Boolean).join(' ') || g.meeting_place || g.title
        async function addSpot(v: Values) {
          const url = v.url ? safeUrl(String(v.url)) : ''
          if (url === null) { fail({ code: '23514' }); return false }
          return run(() => must(backend().from('spots').insert({ gather_id: g!.id, kind: String(v.kind), label: String(v.label).trim(), url, note: String(v.note) })))
        }
        return (
          <>
            <h1>{g.title}</h1>
            <p>
              {g.starts_at && <>{t('meetAt')}: {formatDateTime(g.starts_at, locale, profile.timezone)}<br /></>}
              {g.meeting_place && <>{t('meetingPlace')}: <ExternalLink href={mapSearch(g.meeting_place)}>{g.meeting_place}</ExternalLink><br /></>}
              {g.discovery_events && <ExternalLink href={g.discovery_events.official_url}>{t('officialPage')}</ExternalLink>}
              {g.note && <><br />{g.note}</>}
            </p>
            {g.starts_at && g.ends_at && (
              <Button variant="ghost" onClick={() => run(async () => {
                await must(backend().from('personal_events').insert({ label: g.title.slice(0, 120), starts_at: g.starts_at, ends_at: g.ends_at }))
                toast('saved')
              })}>{t('addToCalendar')}</Button>
            )}
            <Card title={t('attendance')}>
              <div className="row">
                {(['yes', 'maybe', 'no'] as const).map((a) => <Button key={a} variant="ghost" aria-pressed={me?.attendance === a} onClick={() => answer({ attendance: a })}>{t(`att_${a}`)}</Button>)}
              </div>
              <Select label={t('ticket')} value={me?.ticket ?? 'unknown'} onChange={(v) => answer({ ticket: v as Going['ticket'] })}
                options={(['unknown', 'none', 'bought'] as const).map((v) => ({ value: v, label: t(`ticket_${v}`) }))} />
              <ul className="list">
                {g.gather_members.map((m) => <li key={m.user_id}><span>{m.profiles?.display_name}</span><span className="muted">{t(`att_${m.attendance}`)} ・ {t(`ticket_${m.ticket}`)}</span></li>)}
              </ul>
            </Card>
            <Card title={t('afterHours')}>
              <p className="muted">{t('afterHoursNote')}</p>
              <div className="row">
                {KINDS.map((k) => <ExternalLink key={k} className="btn ghost" href={mapSearch(`${near} ${SEARCH[k][locale === 'ja' ? 0 : 1]}`)}>{t(k)}</ExternalLink>)}
              </div>
              <ul className="list">
                {g.spots.map((s) => {
                  const voted = s.spot_votes.some((v) => v.user_id === profile.id)
                  return (
                    <li key={s.id}>
                      <span><strong>{s.label}</strong> <span className="muted">{t(s.kind)} ・ {s.spot_votes.length}{t('votes')}</span> {s.url && <ExternalLink href={s.url}>{t('open')}</ExternalLink>}{s.note && <><br /><span className="muted">{s.note}</span></>}</span>
                      <span className="row">
                        <Button variant="ghost" aria-pressed={voted} onClick={() => run(() => must(voted
                          ? backend().from('spot_votes').delete().eq('spot_id', s.id).eq('user_id', profile.id)
                          : backend().from('spot_votes').insert({ spot_id: s.id })))}>{t('vote')}</Button>
                        {s.created_by === profile.id && <Button variant="ghost" onClick={() => run(() => must(backend().from('spots').delete().eq('id', s.id)))}>{t('remove')}</Button>}
                      </span>
                    </li>
                  )
                })}
              </ul>
              <RecordForm reset submit={t('addSpot')} onSubmit={addSpot} fields={[
                { name: 'kind', label: t('spotKind'), type: 'select', options: KINDS.map((k) => ({ value: k, label: t(k) })) },
                { name: 'label', label: t('spotName'), required: true, max: 120 },
                { name: 'url', label: t('spotUrl'), type: 'url', max: 500 },
                { name: 'note', label: t('spotNote'), max: 200 },
              ]} />
            </Card>
          </>
        )
      }}
    </Loaded>
  )
}
