'use client'
import type { ReactNode } from 'react'
import { rankSongs, type BoardData, type BoardSong, type Part, type SongVote } from '@/lib/domain/board'
import { useApp } from '../providers'
import { Button } from '../ui'

const PARTS: { part: Part; key: 'partOk' | 'partPractice' | 'partNo' }[] = [
  { part: 'ok', key: 'partOk' }, { part: 'practice', key: 'partPractice' }, { part: 'no', key: 'partNo' },
]

/** Song candidates: who wants it, and whether each person can play their part. */
export function Songs({ data, onVote, extra }: {
  data: BoardData
  /** Only the field that was tapped, so quick taps cannot overwrite each other. */
  onVote: (songId: string, vote: Partial<SongVote>) => void
  extra?: (song: BoardSong) => ReactNode
}) {
  const { t } = useApp()
  if (!data.songs.length) return <p className="muted">{t('noCandidates')}</p>
  return (
    <ol className="list set">
      {rankSongs(data.songs).map((song) => {
        const mine: SongVote = data.me?.songs[song.id] ?? { want: false, part: null }
        return (
          <li key={song.id}>
            <span>
              {song.title} <span className="muted">{song.artist}</span>
              {song.chosen && <em className="chosen">{t('chosen')}</em>}
              {song.url && <a href={song.url} target="_blank" rel="noopener noreferrer">{t('listen')}</a>}
              <span className="muted tally">{t('wantCount')} {song.want} ／ {t('partOk')} {song.ok}・{t('partPractice')} {song.practice}・{t('partNo')} {song.no}</span>
              <span className="row">
                <Button variant="ghost" aria-pressed={mine.want} onClick={() => onVote(song.id, { want: !mine.want })}>♥ {t('want')}</Button>
                {PARTS.map((p) => (
                  <Button key={p.part} variant="ghost" aria-pressed={mine.part === p.part} onClick={() => onVote(song.id, { part: p.part })}>{t(p.key)}</Button>
                ))}
                {extra?.(song)}
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
