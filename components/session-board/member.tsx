'use client'
import { useState } from 'react'
import { backend } from '@/lib/backend'
import type { BoardData, SongVote } from '@/lib/domain/board'
import type { Availability } from '@/lib/domain/poll'
import { overlaps, zonedToUtc } from '@/lib/domain/time'
import { onDays } from '@/lib/domain/ics'
import { agenda, attendingShows } from '@/lib/queries'
import { safeUrl } from '@/lib/domain/url'
import { useBand } from '../band'
import { must, useLoad } from '../data'
import { RecordForm, type Values } from '../form'
import { Loaded } from '../list'
import { useApp } from '../providers'
import { useSession } from '../session'
import { Button } from '../ui'
import { LiveCountdown } from './countdown'
import { Guests } from './guests'
import { CandidateNotes } from './notes'
import { Recordings } from './recordings'
import { StudioPicker } from './studios'
import { SessionView } from './view'

/** The band's own "next session" screen. */
export function MemberBoard() {
  const { t, toast, fail, confirm } = useApp()
  const { profile } = useSession()
  const { band, admin } = useBand()
  const [link, setLink] = useState('')
  const state = useLoad(() => must<BoardData>(backend().rpc('member_board', { p_band: band.id })), [band.id])

  // Only the viewer's own plans: row level security returns nothing else, and nothing is shared.
  const mine = useLoad(() => agenda(new Date().toISOString()), [band.id])
  const shows = useLoad(() => attendingShows(new Date().toISOString().slice(0, 10)), [band.id])
  const busyWith = (slot: { starts_at: string; ends_at: string }) => [
    ...(mine.data?.events ?? []).map((e) => ({ ...e, label: `${e.bands?.name ?? ''} ${e.title}` })),
    ...(mine.data?.personal ?? []),
  ].filter((o) => overlaps(o, slot)).map((o) => o.label)
    .concat((shows.data ?? []).filter((s) => onDays(slot, s, profile.timezone)).map((s) => s.label))

  async function run(action: () => Promise<unknown>) {
    try { await action(); state.reload() } catch (error) { fail(error); return false }
  }
  const answer = (slotId: string, availability: Availability) => run(() => must(backend().from('poll_votes')
    .upsert({ slot_id: slotId, user_id: profile.id, availability }, { onConflict: 'slot_id,user_id' })))
  const vote = (songId: string, v: Partial<SongVote>) => run(() => must(backend().from('candidate_votes')
    .upsert({ candidate_id: songId, user_id: profile.id, ...v }, { onConflict: 'candidate_id,user_id' })))

  async function addDate(v: Values) {
    return run(async () => {
      const starts_at = zonedToUtc(String(v.start), profile.timezone)
      const ends_at = zonedToUtc(String(v.end), profile.timezone)
      if (ends_at <= starts_at) throw { code: '23514' }
      const open = await must<{ id: string }[]>(backend().from('polls').select('id')
        .eq('band_id', band.id).eq('status', 'OPEN').eq('event_type', 'REHEARSAL').limit(1))
      const poll_id = open[0]?.id
        ?? (await must<{ id: string }>(backend().from('polls').insert({ band_id: band.id, title: t('nextSession') }).select().single())).id
      await must(backend().from('poll_slots').insert({ poll_id, starts_at, ends_at, place: '' }))
    })
  }
  async function addSong(v: Values) {
    const url = v.url ? safeUrl(String(v.url)) : ''
    if (url === null) { fail({ code: '23514' }); return false }
    return run(() => must(backend().from('song_candidates').insert({
      band_id: band.id, title: String(v.title).trim(), artist: String(v.artist).trim(), url, proposed_by: profile.id,
    })))
  }
  async function share() {
    if (!(await confirm(t('newLinkWarn')))) return
    try {
      const token = await must<string>(backend().rpc('create_board_link', { p_band: band.id }))
      const url = `${window.location.origin}/s/${token}`
      setLink(url)
      await navigator.clipboard?.writeText(url).then(() => toast('copied'), () => {})
    } catch (error) { fail(error) }
  }
  async function stopSharing() {
    if (await confirm(t('stopLinkWarn'))) await run(async () => { await must(backend().rpc('revoke_board_link', { p_band: band.id })); setLink('') })
  }

  return (
    <>
      <div className="share">
        {admin && <Button onClick={share}>{t('makeLink')}</Button>}
        {admin && <Button variant="ghost" onClick={stopSharing}>{t('stopLink')}</Button>}
        <p className="muted">{t(admin ? 'linkNote' : 'linkAdminOnly')}</p>
        {link && <label className="field wide"><span>{t('linkLabel2')}</span><input className="control" readOnly value={link} onFocus={(e) => e.target.select()} /></label>}
        {admin && <Guests bandId={band.id} onChange={state.reload} />}
      </div>
      <LiveCountdown bandId={band.id} />
      <Loaded state={state}>
        {(data) => (
          <SessionView data={data} timezone={profile.timezone} onAnswer={answer} onVote={vote}
            slotNote={(s) => {
              const busy = busyWith(s)
              return busy.length ? <p className="clash">⚠ {t('clash')}: {busy.join(', ')} <small>{t('onlyYouSee')}</small></p> : null
            }}
            slotExtra={admin ? (s) => <Button onClick={() => run(() => must(backend().rpc('confirm_poll', { p_poll: s.poll_id, p_slot: s.id })))}>{t('confirmSlot')}</Button> : undefined}
            dateFooter={
              <RecordForm reset submit={t('addSlot')} onSubmit={addDate} fields={[
                { name: 'start', label: t('start'), type: 'datetime-local', required: true },
                { name: 'end', label: t('end'), type: 'datetime-local', required: true },
              ]} />
            }
            studio={<StudioPicker bandId={band.id} next={data.next} admin={admin} onChange={state.reload} />}
            songExtra={(song) => (
              <>
                <CandidateNotes candidateId={song.id} bandId={band.id} />
                <Button variant="ghost" onClick={() => run(() => must(backend().from('song_candidates').update({ chosen: !song.chosen }).eq('id', song.id)))}>{t(song.chosen ? 'unchoose' : 'choose')}</Button>
                {admin && <Button variant="ghost" onClick={async () => { if (await confirm(t('confirmRemove'))) await run(() => must(backend().from('song_candidates').delete().eq('id', song.id))) }}>{t('remove')}</Button>}
              </>
            )}
            songFooter={
              <RecordForm reset submit={t('propose')} onSubmit={addSong} fields={[
                { name: 'title', label: t('songTitle'), required: true, max: 120 },
                { name: 'artist', label: t('artist'), max: 120 },
                { name: 'url', label: t('refUrl'), type: 'url', max: 500 },
              ]} />
            }
            recordings={<Recordings bandId={band.id} admin={admin} />}
          />
        )}
      </Loaded>
    </>
  )
}
