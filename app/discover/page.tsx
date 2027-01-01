'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Header } from '@/components/brand'
import { must, useLoad } from '@/components/data'
import { Interest } from '@/components/interest'
import { Loaded } from '@/components/list'
import { ExternalLink } from '@/components/plan'
import { signedInBands } from '@/components/plan-claim'
import { useApp } from '@/components/providers'
import { Button, Select } from '@/components/ui'
import { backend } from '@/lib/backend'
import { webSearch } from '@/lib/domain/links'

const PAGE = 20
export type Show = { id: string; country: string; city: string; venue: string; title: string; kind: string; start_date: string | null; end_date: string | null; status: string; official_url: string; verified_on: string }
type Country = { code: string; label_ja: string; label_en: string }

export default function Discover() {
  const { t, locale } = useApp()
  const [country, setCountry] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const countries = useLoad(() => must<Country[]>(backend().from('countries').select('*').order('sort')), [])
  const bands = useLoad(signedInBands, [])
  const state = useLoad(() => {
    let q = backend().from('discovery_events').select('*')
      .gte('end_date', from || new Date().toISOString().slice(0, 10)).order('start_date').range(page * PAGE, page * PAGE + PAGE)
    if (country) q = q.eq('country', country)
    if (to) q = q.lte('start_date', to)
    // Only letters, numbers and spaces reach the filter expression.
    const words = query.replace(/[^\p{L}\p{N} ]/gu, '').trim()
    if (words) q = q.or(['title', 'city', 'venue', 'artists', 'genres'].map((c) => `${c}.ilike.%${words}%`).join(','))
    return must<Show[]>(q)
  }, [country, from, to, query, page])
  const change = (set: (v: string) => void) => (v: string) => { set(v); setPage(0) }
  const field = (label: string, value: string, set: (v: string) => void, type = 'text') => (
    <label className="field"><span>{label}</span><input className="control" type={type} value={value} onChange={(e) => change(set)(e.target.value)} /></label>
  )

  return (
    <>
      <Header />
      <main>
        <h1>{t('findShows')}</h1>
        <p className="muted">{t('discoverNote')}</p>
        <div className="form">
          <Select label={t('country')} value={country} onChange={change(setCountry)}
            options={[{ value: '', label: t('allCountries') }, ...(countries.data ?? []).map((c) => ({ value: c.code, label: locale === 'ja' ? c.label_ja : c.label_en }))]} />
          {field(t('eventKeyword'), query, setQuery)}
          {field(t('fromDate'), from, setFrom, 'date')}
          {field(t('toDate'), to, setTo, 'date')}
        </div>
        {bands.data === null && <p className="notice">{t('signInToKeep')} <Link href="/auth?next=/discover">{t('signIn')}</Link></p>}
        <Loaded state={state}>
          {(rows) => (
            <>
              <ul className="list">
                {rows.slice(0, PAGE).map((e) => (
                  <li key={e.id} className="show">
                    <span>
                      <span className="date">{e.start_date}{e.end_date && e.end_date !== e.start_date && ` – ${e.end_date}`}</span>
                      <strong>{e.title}</strong>
                      <span className="muted">{[e.country, e.city, e.venue].filter(Boolean).join(' ・ ')}</span>
                      <span className="muted"><ExternalLink href={e.official_url}>{t('officialPage')}</ExternalLink> ({t('checkedOn')} {e.verified_on})</span>
                    </span>
                    {bands.data && <Interest eventId={e.id} bands={bands.data} />}
                  </li>
                ))}
                {!rows.length && <li>{t('noResults')}</li>}
              </ul>
              <div className="row">
                {page > 0 && <Button variant="ghost" onClick={() => setPage(page - 1)}>{t('prevPage')}</Button>}
                {rows.length > PAGE && <Button variant="ghost" onClick={() => setPage(page + 1)}>{t('nextPage')}</Button>}
              </div>
            </>
          )}
        </Loaded>
        <p><ExternalLink href={webSearch(`${query || 'music festival'} ${country} ${from.slice(0, 4) || new Date().getFullYear()}`)}>{t('webSearch')}</ExternalLink></p>
      </main>
    </>
  )
}
