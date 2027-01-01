'use client'
import { useState, type ReactNode } from 'react'
import { backend } from '@/lib/backend'
import { mapSearch, matches } from '@/lib/domain/links'
import { must, useLoad } from './data'
import { Loaded } from './list'
import type { Show } from './shows'
import { ExternalLink } from './plan'
import { useApp } from './providers'
import { Select } from './ui'

export type CatalogStudio = { id: string; country: string; city: string; station: string; name: string; features: string; booking_url: string; source_url: string; verified_on: string }

type Country = { code: string; label_ja: string; label_en: string }

export function useCountries(): Country[] {
  return useLoad(() => must<Country[]>(backend().from('countries').select('*').order('sort')), []).data ?? []
}

/** Festivals and shows to put on a guest plan. */
export function ShowPicker({ action }: { action: (e: Show) => ReactNode }) {
  const { t } = useApp()
  const [query, setQuery] = useState('')
  const state = useLoad(() => must<Show[]>(backend().from('discovery_events').select('*')
    .gte('end_date', new Date().toISOString().slice(0, 10)).order('start_date').limit(200)), [])
  return (
    <>
      <label className="field"><span>{t('eventKeyword')}</span><input className="control" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <Loaded state={state}>
        {(all) => (
          <ul className="list">
            {all.filter((e) => matches([e.title, e.city, e.venue, e.country, e.artists, e.genres], query)).slice(0, 10).map((e) => (
              <li key={e.id}>
                <span><strong>{e.title}</strong><br /><span className="muted">{[e.start_date, e.country, e.venue].filter(Boolean).join(' ・ ')}</span></span>
                <span className="row">{action(e)}</span>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </>
  )
}

/** Curated studios with their sources. No availability: that stays on the official page. */
export function Catalog({ action }: { action?: (s: CatalogStudio) => ReactNode }) {
  const { t, locale } = useApp()
  const [query, setQuery] = useState('')
  const [country, setCountry] = useState('')
  const countries = useCountries()
  const state = useLoad(() => must<CatalogStudio[]>(backend().from('catalog_studios').select('*').order('name').limit(200)), [])
  return (
    <>
      <Select label={t('country')} value={country} onChange={setCountry}
        options={[{ value: '', label: t('allCountries') }, ...countries.map((c) => ({ value: c.code, label: locale === 'ja' ? c.label_ja : c.label_en }))]} />
      <label className="field"><span>{t('keyword')}</span><input className="control" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <Loaded state={state}>
        {(all) => {
          const found = all.filter((s) => (!country || s.country === country) && matches([s.name, s.city, s.station, s.features], query))
          return (
            <ul className="list">
              {found.map((s) => (
                <li key={s.id}>
                  <span>
                    <strong>{s.name}</strong><br />
                    <span className="muted">{[s.city, s.station, s.features].filter(Boolean).join(' ・ ')}</span><br />
                    <span className="muted"><ExternalLink href={s.source_url}>{t('sourcePage')}</ExternalLink> ({t('checkedOn')} {s.verified_on})</span>
                  </span>
                  <span className="row">{action?.(s)}<ExternalLink className="btn ghost" href={s.booking_url}>{t('bookingPage')}</ExternalLink></span>
                </li>
              ))}
              {!found.length && <li>{t('noResults')}</li>}
            </ul>
          )
        }}
      </Loaded>
      <p><ExternalLink href={mapSearch(`${query} rehearsal studio スタジオ`)}>{t('mapSearch')}</ExternalLink></p>
    </>
  )
}
