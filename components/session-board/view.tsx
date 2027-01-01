'use client'
import type { ReactNode } from 'react'
import type { BoardData, BoardSlot, BoardSong, SongVote } from '@/lib/domain/board'
import type { Availability } from '@/lib/domain/poll'
import { formatDateTime } from '@/lib/domain/time'
import type { Key } from '@/lib/i18n/dictionary'
import { useApp } from '../providers'
import { Dates } from './dates'
import { Songs } from './songs'

export function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="step" aria-label={title}>
      <h2><span aria-hidden="true">{n}</span>{title}</h2>
      {children}
    </section>
  )
}

const RESERVATION: Record<string, Key> = { NONE: 'NONE', REQUESTED: 'REQUESTED', BOOKED: 'BOOKED', CANCELLED: 'CANCELLED_BOOKING' }

/** The one screen members, guests and the demo share: date, studio, songs, recordings. */
export function SessionView({ data, timezone, onAnswer, onVote, slotExtra, slotNote, songExtra, dateFooter, studio, songFooter, recordings }: {
  data: BoardData
  timezone: string
  onAnswer: (slotId: string, a: Availability) => void
  onVote: (songId: string, vote: Partial<SongVote>) => void
  slotExtra?: (slot: BoardSlot) => ReactNode
  slotNote?: (slot: BoardSlot) => ReactNode
  songExtra?: (song: BoardSong) => ReactNode
  dateFooter?: ReactNode
  studio?: ReactNode
  songFooter?: ReactNode
  recordings: ReactNode
}) {
  const { t, locale } = useApp()
  const next = data.next
  return (
    <>
      <p className="next" role="status">
        {next
          ? <><span>{t('nextSession')}</span><strong>{formatDateTime(next.starts_at, locale, timezone)}</strong><span>{next.venue || t('venueUndecided')}</span></>
          : <><span>{t('nextSession')}</span><strong>{t('undecided')}</strong><span>{t('answerDates')}</span></>}
      </p>
      <Step n={1} title={t('stepDates')}>
        <Dates data={data} timezone={timezone} onAnswer={onAnswer} extra={slotExtra} note={slotNote} />
        {dateFooter}
      </Step>
      <Step n={2} title={t('stepStudio')}>
        {next ? (
          <p>
            {next.venue_url ? <a href={next.venue_url} target="_blank" rel="noopener noreferrer">{next.venue}</a> : next.venue || t('venueUndecided')}
            <span className={next.reservation === 'BOOKED' ? 'good' : 'muted'}> ／ {t(RESERVATION[next.reservation] ?? 'NONE')}</span>
          </p>
        ) : <p className="muted">{t('studioAfterDate')}</p>}
        {studio}
      </Step>
      <Step n={3} title={t('stepSongs')}>
        <Songs data={data} onVote={onVote} extra={songExtra} />
        {songFooter}
      </Step>
      <Step n={4} title={t('stepRecordings')}>{recordings}</Step>
    </>
  )
}
