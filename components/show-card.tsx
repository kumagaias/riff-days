'use client'
import type { ReactNode } from 'react'
import { flag, nearest, type Point } from '@/lib/domain/shows'
import { ExternalLink } from './plan'
import { useApp } from './providers'
import { ResultCard } from './search'
import type { Show } from './shows'

/** "about 40 km" to the closest venue, once the reader has shared a position. */
export function Distance({ here, places }: { here: Point | null; places?: Point[] }) {
  const { t, locale } = useApp()
  const km = here ? nearest(here, { places }) : Infinity
  return Number.isFinite(km) ? <strong> ・ {t('about')}{Math.round(km).toLocaleString(locale)} km</strong> : null
}

export function ShowCard({ show, here, onArtist, children }: { show: Show; here: Point | null; onArtist: (name: string) => void; children: ReactNode }) {
  const { t, locale } = useApp()
  const part = (date: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options }).format(new Date(`${date}T00:00:00Z`))
  const start = show.start_date
  const end = show.end_date && show.end_date !== start ? show.end_date : null
  const artists = (show.artists ?? '').split('\n').filter(Boolean)
  const sameMonth = !!start && !!end && start.slice(0, 7) === end.slice(0, 7)

  return (
    <ResultCard
      tile={start && (
        <time dateTime={start} title={end ? `${start} – ${end}` : start}>
          <span>{part(start, { month: 'short' })}</span>
          <b>{Number(start.slice(8))}{sameMonth && <>–{Number(end.slice(8))}</>}</b>
          {end && !sameMonth && <span>〜 {part(end, { month: 'short', day: 'numeric' })}</span>}
          <small>{start.slice(0, 4)}</small>
        </time>
      )}
      title={<><span aria-hidden="true">{flag(show.country)}</span> {show.title}{show.status !== 'scheduled' && <em className="chosen">{t(show.status)}</em>}</>}
      meta={<>{[show.country, show.city, show.venue].filter(Boolean).join(' ・ ')}<Distance here={here} places={show.places} /></>}
      source={<><ExternalLink href={show.official_url}>{t('officialPage')}</ExternalLink> ・ {t('checkedOn')} {show.verified_on}</>}>
      {children}
      {artists.length > 0 && (
        <details className="lineup">
          <summary>{t('lineup')} {artists.length}{t('countActs')}</summary>
          <div className="chips">
            {artists.map((name) => <button key={name} type="button" className="chip" onClick={() => onArtist(name)}>{name}</button>)}
          </div>
          {show.lineup_url && <p className="small"><ExternalLink href={show.lineup_url}>{t('lineupPage')}</ExternalLink></p>}
        </details>
      )}
    </ResultCard>
  )
}
