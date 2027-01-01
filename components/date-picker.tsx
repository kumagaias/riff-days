'use client'
import { useState } from 'react'
import { useApp } from './providers'
import { Button } from './ui'

/** One candidate: a local day, and its own start time when it differs from the shared one. */
export type Option = { date: string; time: string }

const pad = (n: number) => String(n).padStart(2, '0')
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const toDate = (key: string) => new Date(`${key}T00:00`)
const byDate = (a: Option, b: Option) => a.date.localeCompare(b.date)

/** A day can still be picked today, but not a time that has already gone by. */
export const isPast = (option: Option, startTime: string) => new Date(`${option.date}T${option.time || startTime}`).getTime() <= Date.now()

/** Tap days to pick them, as many as needed. */
export function DatePicker({ value, max, startTime, onStartTime, onChange }: {
  value: Option[]
  max: number
  startTime: string
  onStartTime: (time: string) => void
  onChange: (options: Option[]) => void
}) {
  const { t, locale } = useApp()
  const today = dayKey(new Date())
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const year = month.getFullYear()
  const index = month.getMonth()
  const days = Array.from({ length: new Date(year, index + 1, 0).getDate() }, (_, i) => dayKey(new Date(year, index, i + 1)))
  const name = (key: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, options).format(toDate(key))

  const toggle = (date: string) => onChange(value.some((o) => o.date === date)
    ? value.filter((o) => o.date !== date)
    : [...value, { date, time: '' }].sort(byDate))
  const edit = (at: number, time: string) => onChange(value.map((o, i) => (i === at ? { ...o, time } : o)))

  return (
    <div className="picker wide">
      <div className="picker-side">
        <p className="muted">{t('pickDates')}</p>
        <label className="field">
          <span>{t('startTime')}</span>
          <input className="control" type="time" required value={startTime} onChange={(e) => onStartTime(e.target.value)} />
        </label>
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
                  aria-pressed={picked} aria-label={name(date, { year: 'numeric', month: 'long', day: 'numeric' })}
                  disabled={date < today || (!picked && value.length >= max)} onClick={() => toggle(date)}>
                  {i + 1}
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <div className="picker-side">
        <p className="muted">{t('chosenDates')} {value.length}/{max}</p>
        {value.length === 0 ? <p className="slot empty muted">{t('noPicks')}</p> : (
          <ul className="slots">
            {value.map((o, i) => {
              const label = name(o.date, { month: 'short', day: 'numeric', weekday: 'short' })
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
