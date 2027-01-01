'use client'
import { useState } from 'react'
import { mapSearch } from '@/lib/domain/links'
import { ExternalLink } from './plan'
import { useApp } from './providers'
import { Button, Card } from './ui'

// A fictional festival: nothing here is a real event, place or person.
const COPY = {
  ja: { fest: '架空フェス 2027', where: '架空市・みどりの広場', share: 'Ben と Cy が「行きたい」を共有', meet: '11:00 北ゲート前に集合', picks: ['終演後のそば屋（例）', 'ノンアルもあるビストロ（例）'] },
  en: { fest: 'Made-up Fields 2027', where: 'Nowhere City, Green Park', share: 'Ben and Cy shared “want to go”', meet: 'Meet at the north gate, 11:00', picks: ['Noodle place after the show (sample)', 'Bistro with alcohol-free drinks (sample)'] },
}

/** Discover → share → meet → eat, in the browser only. */
export function DemoGather() {
  const { t, locale } = useApp()
  const [going, setGoing] = useState(false)
  const [vote, setVote] = useState<number>()
  const copy = COPY[locale]
  return (
    <Card title={t('demoGather')}>
      <p><strong>{copy.fest}</strong><br /><span className="muted">2027-08-07 ・ {copy.where}</span></p>
      <p className="muted">{copy.share}</p>
      <div className="row">
        <Button variant="ghost" aria-pressed={going} onClick={() => setGoing(!going)}>{t('att_yes')}</Button>
        {going && <span>{copy.meet}</span>}
      </div>
      <h3>{t('afterHours')}</h3>
      <ul className="list">
        {copy.picks.map((label, i) => (
          <li key={label}>
            <span>{label} <span className="muted">{(i === 0 ? 2 : 1) + Number(vote === i)}{t('votes')}</span></span>
            <Button variant="ghost" aria-pressed={vote === i} onClick={() => setVote(vote === i ? undefined : i)}>{t('vote')}</Button>
          </li>
        ))}
      </ul>
      <p><ExternalLink href={mapSearch(`${copy.where} lunch`)}>{t('mapSearch')}</ExternalLink></p>
    </Card>
  )
}
