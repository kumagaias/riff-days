'use client'
import type { ReactNode } from 'react'
import { bestDate, type BoardData, type BoardSlot } from '@/lib/domain/board'
import { dayPart } from '@/lib/domain/day-part'
import type { Availability } from '@/lib/domain/poll'
import { formatDateTime } from '@/lib/domain/time'
import { useApp } from '../providers'
import { Button } from '../ui'

const MARK = { yes: '○', maybe: '△', no: '×' } as const

/** Candidate dates as rows, people as marks: the whole band at a glance. */
export function Dates({ data, timezone, onAnswer, extra, note }: {
  data: Pick<BoardData, 'slots' | 'me'>
  timezone: string
  onAnswer: (slotId: string, a: Availability) => void
  extra?: (slot: BoardSlot) => ReactNode
  note?: (slot: BoardSlot) => ReactNode
}) {
  const { t, locale } = useApp()
  if (!data.slots.length) return <p className="muted">{t('noDates')}</p>
  const best = bestDate(data.slots)
  return (
    <>
    <ul className="dates">
      {data.slots.map((s) => (
        <li key={s.id} className={s.id === best ? 'best' : undefined}>
          <div className="when">
            <strong>{formatDateTime(s.starts_at, locale, timezone)}</strong>
            <span className="muted">{dayPart(s.starts_at, s.ends_at, timezone) !== 'dateOnly' && `〜${new Intl.DateTimeFormat(locale, { timeZone: timezone, hour: '2-digit', minute: '2-digit' }).format(new Date(s.ends_at))}`} {s.place}</span>
            {s.id === best && <em>{t('best')}</em>}
          </div>
          <div className="answer" role="group" aria-label={`${formatDateTime(s.starts_at, locale, timezone)} ${t('yourAnswer')}`}>
            {(['yes', 'maybe', 'no'] as const).map((a) => (
              <Button key={a} variant="ghost" aria-label={t(a === 'yes' ? 'canCome' : a === 'maybe' ? 'maybeCome' : 'cannotCome')}
                aria-pressed={data.me?.dates[s.id] === a} onClick={() => onAnswer(s.id, a)}>{MARK[a]}</Button>
            ))}
            {extra?.(s)}
          </div>
          {note?.(s)}
          <ul className="who">
            {s.answers.map((p, i) => (
              <li key={i} data-a={p.a}><b>{MARK[p.a]}</b> {p.name}{p.guest && <small> {t('guest')}</small>}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
    <Matrix slots={data.slots} timezone={timezone} />
    </>
  )
}

/** Everyone by every date, once at least one person has answered. */
function Matrix({ slots, timezone }: { slots: BoardSlot[]; timezone: string }) {
  const { t, locale } = useApp()
  const names = [...new Set(slots.flatMap((s) => s.answers.map((a) => a.name)))]
  if (!names.length || slots.length < 2) return null
  const day = new Intl.DateTimeFormat(locale, { timeZone: timezone, month: 'numeric', day: 'numeric' })
  return (
    <details>
      <summary>{t('matrix')}</summary>
      <div className="scroll">
        <table className="matrix">
          <thead><tr><th scope="col">{t('yourName')}</th>{slots.map((s) => <th key={s.id} scope="col">{day.format(new Date(s.starts_at))}</th>)}</tr></thead>
          <tbody>
            {names.map((name) => (
              <tr key={name}><th scope="row">{name}</th>{slots.map((s) => {
                const a = s.answers.find((x) => x.name === name)?.a
                return <td key={s.id}>{a ? MARK[a] : '—'}</td>
              })}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
