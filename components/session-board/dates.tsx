'use client'
import type { ReactNode } from 'react'
import { bestDate, type BoardData, type BoardSlot } from '@/lib/domain/board'
import type { Availability } from '@/lib/domain/poll'
import { formatDateTime } from '@/lib/domain/time'
import { useApp } from '../providers'
import { Button } from '../ui'

const MARK = { yes: '○', maybe: '△', no: '×' } as const

/** Candidate dates as rows, people as marks: the whole band at a glance. */
export function Dates({ data, timezone, onAnswer, extra }: {
  data: Pick<BoardData, 'slots' | 'me'>
  timezone: string
  onAnswer: (slotId: string, a: Availability) => void
  extra?: (slot: BoardSlot) => ReactNode
}) {
  const { t, locale } = useApp()
  if (!data.slots.length) return <p className="muted">{t('noDates')}</p>
  const best = bestDate(data.slots)
  return (
    <ul className="dates">
      {data.slots.map((s) => (
        <li key={s.id} className={s.id === best ? 'best' : undefined}>
          <div className="when">
            <strong>{formatDateTime(s.starts_at, locale, timezone)}</strong>
            <span className="muted">〜{new Intl.DateTimeFormat(locale, { timeZone: timezone, hour: '2-digit', minute: '2-digit' }).format(new Date(s.ends_at))} {s.place}</span>
            {s.id === best && <em>{t('best')}</em>}
          </div>
          <div className="answer" role="group" aria-label={`${formatDateTime(s.starts_at, locale, timezone)} ${t('yourAnswer')}`}>
            {(['yes', 'maybe', 'no'] as const).map((a) => (
              <Button key={a} variant="ghost" aria-label={t(a === 'yes' ? 'canCome' : a === 'maybe' ? 'maybeCome' : 'cannotCome')}
                aria-pressed={data.me?.dates[s.id] === a} onClick={() => onAnswer(s.id, a)}>{MARK[a]}</Button>
            ))}
            {extra?.(s)}
          </div>
          <ul className="who">
            {s.answers.map((p, i) => (
              <li key={i} data-a={p.a}><b>{MARK[p.a]}</b> {p.name}{p.guest && <small> {t('guest')}</small>}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
