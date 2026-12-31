'use client'
import { useState } from 'react'
import { Header } from '@/components/brand'
import { useApp } from '@/components/providers'
import { Stage } from '@/components/stage'
import { Metronome, Tuner } from '@/components/tools'
import { Button, Card } from '@/components/ui'
import { mmss, move, totalSeconds } from '@/lib/domain/setlist'
import { overlaps } from '@/lib/domain/time'

// Fictional band and lyrics written for this demo.
const SONGS = [
  { title: 'Last Train Chorus', kind: 'SONG', duration_seconds: 252, lyrics: '[G]Desk lamp off, the [D]office sleeps\n[Em]I still hum the [C]part we keep', notes: 'Intro x4' },
  { title: 'MC', kind: 'MC', duration_seconds: 75, lyrics: 'Thanks for coming on a weeknight.', notes: '' },
  { title: 'Saturday Window', kind: 'SONG', duration_seconds: 228, lyrics: '[A]Open up the [E]window wide\n[F#m]Saturday is [D]on our side', notes: '' },
]
const PRACTICE = { starts_at: '2027-02-13T10:00:00Z', ends_at: '2027-02-13T12:00:00Z' }
const OTHER_BAND = { starts_at: '2027-02-13T11:00:00Z', ends_at: '2027-02-13T13:00:00Z' }

export default function Demo() {
  const { t, locale } = useApp()
  const [items, setItems] = useState(SONGS)
  const [perform, setPerform] = useState(false)
  const slot = 600
  const left = slot - totalSeconds(items, true)
  return (
    <>
      <Header />
      <main>
        <h1>{t('tryDemo')}</h1>
        <p className="muted">{t('demoNote')}</p>
        <Card title={`${t('setlist')} — Night Shift Echo`}>
          <p className={left < 0 ? 'warn' : 'good'}>{t('total')} {mmss(slot - left)} / {mmss(slot)} ・ {t(left < 0 ? 'over' : 'remaining')} {mmss(Math.abs(left))}</p>
          <ul className="list">
            {items.map((item, i) => (
              <li key={item.title}>
                <span>{i + 1}. {item.title} <span className="muted">{mmss(item.duration_seconds)}</span></span>
                <span className="row">
                  <Button variant="ghost" aria-label={t('up')} disabled={i === 0} onClick={() => setItems(move(items, i, -1))}>↑</Button>
                  <Button variant="ghost" aria-label={t('down')} disabled={i === items.length - 1} onClick={() => setItems(move(items, i, 1))}>↓</Button>
                </span>
              </li>
            ))}
          </ul>
          <Button variant="ghost" aria-pressed={perform} onClick={() => setPerform(!perform)}>{t('perform')}</Button>
        </Card>
        {perform && <Card><Stage items={items} /></Card>}
        <Card title={t('calendar')}>
          <p>{locale === 'ja' ? '2/13 19:00–21:00 Night Shift Echo 練習（候補）' : 'Feb 13, 19:00–21:00 Night Shift Echo practice (option)'}</p>
          <p>{locale === 'ja' ? '2/13 20:00–22:00 別バンドの予定（あなただけに表示）' : 'Feb 13, 20:00–22:00 Your other band (only you see this)'}</p>
          {overlaps(PRACTICE, OTHER_BAND) && <p className="warn">⚠ {t('conflict')}</p>}
        </Card>
        <Card title={t('aiMc')}>
          <p className="muted">{t('sampleAi')}</p>
          <p>{locale === 'ja' ? '平日の夜に来てくれてありがとう。次は土曜の朝に窓を開けたくて作った曲です。' : 'Thanks for coming on a weeknight. This next one is about opening the window on a Saturday.'}</p>
        </Card>
        <Tuner />
        <Metronome />
      </main>
    </>
  )
}
