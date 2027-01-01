'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Header } from '@/components/brand'
import { must, useLoad } from '@/components/data'
import { Interest } from '@/components/interest'
import { Loaded } from '@/components/list'
import { ExternalLink } from '@/components/plan'
import { useCountry } from '@/components/country'
import { signedInBands } from '@/components/plan-claim'
import { useApp } from '@/components/providers'
import { Chips, ResultBar, SearchFilters, useSort } from '@/components/search'
import { ShowCard } from '@/components/show-card'
import { Bookmarks, ShareShow, type Show } from '@/components/shows'
import { Button } from '@/components/ui'
import { backend } from '@/lib/backend'
import { webSearch } from '@/lib/domain/links'
import { monthsAfter, sortShows } from '@/lib/domain/shows'

const PAGE = 20
const RANGES = [['all', 'rangeAll', 0], ['3', 'range3', 3], ['6', 'range6', 6], ['custom', 'rangeCustom', 0]] as const

export default function Discover() {
  const { t } = useApp()
  const country = useCountry()
  const [range, setRange] = useState<(typeof RANGES)[number][0]>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [query, setQuery] = useState('')
  const { sort, here, order } = useSort<'soon' | 'name' | 'country'>('soon')
  // Back to the first page when the country changes in the header.
  const [at, setAt] = useState({ page: 0, country: '' })
  const page = at.country === country ? at.page : 0
  const setPage = (next: number) => setAt({ page: next, country })
  const bands = useLoad(signedInBands, [])
  const today = new Date().toISOString().slice(0, 10)
  const months = RANGES.find(([id]) => id === range)![2]
  const since = (range === 'custom' && from) || today
  const until = range === 'custom' ? to : months ? monthsAfter(today, months) : ''

  // The list is small and hand-checked, so it is fetched whole and ordered here.
  const state = useLoad(() => {
    let q = backend().from('discovery_events').select('*').gte('end_date', since).order('start_date').limit(200)
    if (country) q = q.eq('country', country)
    if (until) q = q.lte('start_date', until)
    // Only letters, numbers and spaces reach the filter expression.
    const words = query.replace(/[^\p{L}\p{N} ]/gu, '').trim()
    if (words) q = q.or(['title', 'city', 'venue', 'artists', 'genres'].map((c) => `${c}.ilike.%${words}%`).join(','))
    return must<Show[]>(q)
  }, [country, since, until, query])

  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(0) }
  const day = (label: string, value: string, set: (v: string) => void) => (
    <label className="field"><span>{label}</span><input className="control" type="date" value={value} onChange={(e) => change(set)(e.target.value)} /></label>
  )

  return (
    <>
      <Header />
      <main>
        <h1>{t('findShows')}</h1>
        <p className="muted">{t('discoverNote')}</p>
        <SearchFilters label={t('eventKeyword')} query={query} onQuery={change(setQuery)}>
          <Chips label={t('period')} value={range} onChange={change(setRange)} options={RANGES.map(([id, label]) => ({ value: id, label: t(label) }))} />
          {range === 'custom' && (
            <div className="between-dates">
              {day(t('fromDate'), from, setFrom)}<span aria-hidden="true">〜</span>{day(t('toDate'), to, setTo)}
            </div>
          )}
        </SearchFilters>
        <Loaded state={state}>
          {(rows) => {
            const shows = sortShows(rows, sort, here)
            return (
              <>
                <ResultBar count={shows.length} sort={sort} sorts={['soon', 'near', 'name', 'country']} onSort={(next) => { setPage(0); order(next) }} />
                <ul className="events">
                  {shows.slice(page * PAGE, (page + 1) * PAGE).map((e) => (
                    <ShowCard key={e.id} show={e} here={here}>
                      {bands.data && <Interest eventId={e.id} bands={bands.data} />}
                      <ShareShow show={e} />
                    </ShowCard>
                  ))}
                  {!shows.length && <li>{t('noResults')}</li>}
                </ul>
                <div className="row">
                  {page > 0 && <Button variant="ghost" onClick={() => setPage(page - 1)}>{t('prevPage')}</Button>}
                  {shows.length > (page + 1) * PAGE && <Button variant="ghost" onClick={() => setPage(page + 1)}>{t('nextPage')}</Button>}
                </div>
              </>
            )
          }}
        </Loaded>
        {bands.data === null && <p className="notice">{t('signInToKeep')} <Link href="/auth?next=/discover">{t('signIn')}</Link></p>}
        {bands.data && <Bookmarks />}
        <p><ExternalLink href={webSearch(`${query || 'music festival'} ${country} ${since.slice(0, 4)}`)}>{t('webSearch')}</ExternalLink></p>
      </main>
    </>
  )
}
