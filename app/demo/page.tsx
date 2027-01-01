'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Header } from '@/components/brand'
import { useApp } from '@/components/providers'
import { DemoGather } from '@/components/demo-gather'
import { CommentList } from '@/components/session-board/recordings'
import { SessionView } from '@/components/session-board/view'
import type { BoardData, SongVote } from '@/lib/domain/board'
import type { Availability } from '@/lib/domain/poll'

const answers = (a: Availability, b: Availability, c: Availability) => [
  { name: 'Aki', a, guest: false }, { name: 'Ben', a: b, guest: false }, { name: 'Cy', a: c, guest: true },
]
// A fictional band and fictional songs.
const START: BoardData = {
  band: 'Night Shift Echo',
  next: null,
  slots: [
    { id: 'd1', poll_id: 'p', poll: '', starts_at: '2027-02-13T10:00:00Z', ends_at: '2027-02-13T12:00:00Z', place: '', answers: answers('yes', 'yes', 'maybe') },
    { id: 'd2', poll_id: 'p', poll: '', starts_at: '2027-02-20T10:00:00Z', ends_at: '2027-02-20T12:00:00Z', place: '', answers: answers('yes', 'no', 'yes') },
  ],
  songs: [
    { id: 's1', title: 'Paper Lantern Road', artist: 'The Imaginary Commuters', url: '', chosen: false, want: 2, ok: 2, practice: 1, no: 0 },
    { id: 's2', title: 'Saturday Window', artist: 'Night Shift Echo', url: '', chosen: false, want: 3, ok: 1, practice: 2, no: 0 },
  ],
  me: { name: 'You', dates: {}, songs: {} },
}

export default function Demo() {
  const { t, locale } = useApp()
  const [data, setData] = useState(START)

  const answer = (id: string, a: Availability) => setData((d) => ({
    ...d,
    me: { ...d.me!, dates: { ...d.me!.dates, [id]: a } },
    slots: d.slots.map((s) => (s.id === id ? { ...s, answers: [...s.answers.filter((p) => p.name !== 'You'), { name: 'You', a, guest: true }] } : s)),
  }))
  const vote = (id: string, change: Partial<SongVote>) => setData((d) => {
    const before = d.me!.songs[id]
    const v: SongVote = { want: false, part: null, ...before, ...change }
    return {
      ...d,
      me: { ...d.me!, songs: { ...d.me!.songs, [id]: v } },
      songs: d.songs.map((s) => (s.id !== id ? s : {
        ...s,
        want: s.want + Number(v.want) - Number(Boolean(before?.want)),
        ok: s.ok + Number(v.part === 'ok') - Number(before?.part === 'ok'),
        practice: s.practice + Number(v.part === 'practice') - Number(before?.part === 'practice'),
        no: s.no + Number(v.part === 'no') - Number(before?.part === 'no'),
      })),
    }
  })

  return (
    <>
      <Header />
      <main>
        <h1>{data.band}</h1>
        <p className="muted">{t('demoNote')}</p>
        <SessionView data={data} timezone="Asia/Tokyo" onAnswer={answer} onVote={vote}
          slotNote={(s) => (s.id === 'd2'
            ? <p className="clash">⚠ {t('clash')}: {t('demoClash')} <small>{t('onlyYouSee')}</small></p>
            : null)}
          recordings={
            <article className="take">
              <h3>{locale === 'ja' ? '1月の通し（例）' : 'January run-through (sample)'}</h3>
              <p className="muted">{t('sampleAudio')}</p>
              <CommentList comments={[
                { id: 'c1', user_id: 'a', at_seconds: 83, body: locale === 'ja' ? 'サビの入り、走ってる' : 'Rushing into the chorus', profiles: { display_name: 'Ben' } },
                { id: 'c2', user_id: 'b', at_seconds: 151, body: locale === 'ja' ? 'このハモリは残したい' : 'Keep this harmony', profiles: { display_name: 'Aki' } },
              ]} />
            </article>
          } />
        <DemoGather />
        <p><Link className="btn primary" href="/auth">{t('startOwn')}</Link></p>
      </main>
    </>
  )
}
