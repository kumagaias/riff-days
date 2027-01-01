'use client'
import { useState, type ReactNode } from 'react'
import { flag, type Point } from '@/lib/domain/shows'
import { useCountries } from './catalog'
import { useApp } from './providers'
import { Select } from './ui'

export function Chips<T extends string>({ label, value, options, onChange }: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => <button key={o.value} type="button" className="chip" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  )
}

/** The search box and country chips shared by the festival and studio lists. */
export function SearchFilters({ label, query, onQuery, country, onCountry, children }: {
  label: string
  query: string
  onQuery: (value: string) => void
  country: string
  onCountry: (value: string) => void
  children?: ReactNode
}) {
  const { t, locale } = useApp()
  const countries = useCountries()
  return (
    <div className="filters">
      <input className="control search" type="search" aria-label={label} placeholder={label} value={query} onChange={(e) => onQuery(e.target.value)} />
      <Chips label={t('country')} value={country} onChange={onCountry}
        options={[{ value: '', label: t('allCountries') }, ...countries.map((c) => ({ value: c.code, label: `${flag(c.code)} ${locale === 'ja' ? c.label_ja : c.label_en}` }))]} />
      {children}
    </div>
  )
}

/** Sort order, asking for the position only when "nearest" is chosen. It never leaves the tab. */
export function useSort<S extends string>(initial: S) {
  const { toast } = useApp()
  const [sort, setSort] = useState<S | 'near'>(initial)
  const [here, setHere] = useState<Point | null>(null)
  function order(next: string) {
    if (next !== 'near' || here) return setSort(next as S)
    if (!navigator.geolocation) return toast('noPosition')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setHere([coords.latitude, coords.longitude]); setSort('near') },
      () => toast('noPosition'), { timeout: 10_000, maximumAge: 600_000 })
  }
  return { sort, here: sort === 'near' ? here : null, order }
}

export function ResultBar({ count, sort, sorts, onSort }: { count: number; sort: string; sorts: string[]; onSort: (next: string) => void }) {
  const { t } = useApp()
  return (
    <div className="row between result-bar">
      <strong aria-live="polite">{count}{t('countShows')}</strong>
      <Select label={t('sortBy')} value={sort} onChange={onSort} options={sorts.map((s) => ({ value: s, label: t(`sort_${s}` as 'sort_near') }))} />
    </div>
  )
}

/** One found thing: a tile on the left, then its name, facts and actions. */
export function ResultCard({ tile, title, meta, source, children }: { tile: ReactNode; title: ReactNode; meta: ReactNode; source: ReactNode; children: ReactNode }) {
  return (
    <li className="event-card">
      <div className="event-date">{tile}</div>
      <div className="event-body">
        <h2>{title}</h2>
        <p className="muted">{meta}</p>
        <p className="muted small">{source}</p>
        <div className="row">{children}</div>
      </div>
    </li>
  )
}
