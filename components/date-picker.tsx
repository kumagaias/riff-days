'use client'
import { useState, useSyncExternalStore } from 'react'
import { DATE_ONLY, DAY_PARTS } from '@/lib/domain/day-part'
import { useApp } from './providers'
import { Button } from './ui'

/** One candidate: a local day, and its own start time when it differs from the shared one. */
export type Option = { date: string; time: string }

const pad = (n: number) => String(n).padStart(2, '0')
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const toDate = (key: string) => new Date(`${key}T00:00`)
const byDate = (a: Option, b: Option) => a.date.localeCompare(b.date)

/** A day can still be picked today, but not a time that has already gone by. */
export const isPast = (option: Option, startTime: string) => new Date(`${option.date}T${option.time === DATE_ONLY ? '23:59' : option.time || startTime}`).getTime() <= Date.now()

const never = () => () => {}

/** Tap days to pick them, as many as needed. */
export function DatePicker({ value, max, startTime, onStartTime, onChange, parts }: {
  value: Option[]
  max: number
  startTime: string
  onStartTime: (time: string) => void
  onChange: (options: Option[]) => void
  /** Pick "afternoon" or "evening" for each day instead of clock times. */
  parts?: boolean
}) {
  const { t, locale } = useApp()
  // Empty while prerendering: the day is the visitor's, not the build's.
  const today = useSyncExternalStore(never, () => dayKey(new Date()), () => '')
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const year = month.getFullYear()
  const index = month.getMonth()
  const days = Array.from({ length: new Date(year, index + 1, 0).getDate() }, (_, i) => dayKey(new Date(year, index, i + 1)))
  const name = (key: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, options).format(toDate(key))

  const added = (date: string): Option[] => [{ date, time: parts ? DATE_ONLY : '' }]
  const toggle = (date: string) => onChange(value.some((o) => o.date === date)
    ? value.filter((o) => o.date !== date)
    : [...value, ...added(date)].slice(0, max).sort((a, b) => byDate(a, b) || a.time.localeCompare(b.time)))
  // A day is either the date alone or the parts chosen for it.
  const flip = (date: string, time: string) => {
    const others = value.filter((o) => o.date !== date)
    const times = value.filter((o) => o.date === date && o.time !== DATE_ONLY).map((o) => o.time)
    const next = times.includes(time) ? times.filter((x) => x !== time) : [...times, time]
    onChange([...others, ...(next.length ? next.sort() : [DATE_ONLY]).map((x) => ({ date, time: x }))].sort((a, b) => byDate(a, b) || a.time.localeCompare(b.time)))
  }
  const day = (date: string) => name(date, { month: 'short', day: 'numeric', weekday: 'short' })
  const edit = (at: number, time: string) => onChange(value.map((o, i) => (i === at ? { ...o, time } : o)))

  if (!today) return <div className="picker wide" />

  return (
    <div className="picker wide">
      <div className="picker-side">
        <p className="muted">{t('pickDates')}</p>
        {!parts && (
          <label className="field">
            <span>{t('startTime')}</span>
            <input className="control" type="time" required value={startTime} onChange={(e) => onStartTime(e.target.value)} />
          </label>
        )}
        <div className="calendar">
          <div className="row between">
            <Button variant="ghost" aria-label={t('prevMonth')} disabled={days[0]! <= today} onClick={() => setMonth(new Date(year, index - 1, 1))}>‹</Button>
            <strong aria-live="polite">{name(days[0]!, { year: 'numeric', month: 'long' })}</strong>
            <Button variant="ghost" aria-label={t('nextMonth')} onClick={() => setMonth(new Date(year, index + 1, 1))}>›</Button>
          </div>
          <div className="month">
            {/* 2027-01-03 is a Sunday: seven days from it name the columns. */}
            {[3, 4, 5, 6, 7, 8, 9].map((d) => <span key={d} className="muted" aria-hidden="true">{name(`2027-01-0${d}`, { weekday: 'narrow' })}</span>)}
            {days.map((date, i) => {
              const picked = value.some((o) => o.date === date)
              return (
                <button key={date} type="button" className="day" style={i === 0 ? { gridColumnStart: toDate(date).getDay() + 1 } : undefined}
                  aria-current={date === today ? 'date' : undefined} aria-pressed={picked} aria-label={name(date, { year: 'numeric', month: 'long', day: 'numeric' })}
                  disabled={date < today || (!picked && value.length >= max)} onClick={() => toggle(date)}>
                  {i + 1}
                  {date === today && <small aria-hidden="true">{t('today')}</small>}
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <div className="picker-side">
        <p className="muted">{t('chosenDates')} {value.length}/{max}</p>
        {value.length === 0 ? <p className="slot empty muted">{t('noPicks')}</p> : parts ? (
          <ul className="slots">
            {[...new Set(value.map((o) => o.date))].map((date) => (
              <li key={date} className="slot">
                <strong>{day(date)}</strong>
                <span className="parts">
                  {DAY_PARTS.map((p) => {
                    const on = value.some((o) => o.date === date && o.time === p.time)
                    return <Button key={p.key} variant="ghost" aria-label={`${day(date)} ${t(p.key)}`} aria-pressed={on}
                      disabled={!on && ((value.length >= max && !value.some((o) => o.date === date && o.time === DATE_ONLY)) || isPast({ date, time: p.time }, p.time))} onClick={() => flip(date, p.time)}>{t(p.key)}</Button>
                  })}
                </span>
                <Button variant="ghost" aria-label={`${day(date)} ${t('remove')}`} onClick={() => toggle(date)}>×</Button>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="slots">
            {value.map((o, i) => {
              const label = day(o.date)
              return (
                <li key={`${o.date}-${i}`} className="slot">
                  <strong>{label}{isPast(o, startTime) && <small className="warn">{t('pastTime')}</small>}</strong>
                  <input className="control slot-time" type="time" aria-label={`${label} ${t('startTime')}`} value={o.time || startTime} onChange={(e) => edit(i, e.target.value)} />
                  <Button variant="ghost" disabled={value.length >= max} aria-label={`${label} ${t('anotherTime')}`}
                    onClick={() => onChange([...value.slice(0, i + 1), { date: o.date, time: '' }, ...value.slice(i + 1)])}>＋</Button>
                  <Button variant="ghost" aria-label={`${label} ${t('remove')}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>×</Button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
