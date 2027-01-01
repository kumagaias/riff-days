'use client'
import { useState, type ReactNode } from 'react'
import { backend } from '@/lib/backend'
import { mapSearch, matches } from '@/lib/domain/links'
import { flag, nearest, nearStation, stationPoint, type Point } from '@/lib/domain/shows'
import { useCountry } from './country'
import { must, useLoad } from './data'
import { Loaded } from './list'
import { ResultBar, ResultCard, SearchFilters, useSort } from './search'
import { Distance } from './show-card'
import type { Show } from './shows'
import { ExternalLink } from './plan'
import { useApp } from './providers'
import { Button } from './ui'

export type CatalogStudio = { id: string; country: string; city: string; station: string; name: string; features: string; booking_url: string; source_url: string; verified_on: string; places?: Point[] }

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
export function Catalog({ action, needPlace }: {
  action?: (s: CatalogStudio) => ReactNode
  /** List nothing until we know where: the visitor's position or a typed area. */
  needPlace?: boolean
}) {
  const { t } = useApp()
  const [query, setQuery] = useState('')
  const country = useCountry()
  const { sort, here, order } = useSort<'name'>('name')
  const state = useLoad(() => must<CatalogStudio[]>(backend().from('catalog_studios').select('*').order('name').limit(200)), [])
  return (
    <>
      <SearchFilters label={t('keyword')} query={query} onQuery={setQuery} />
      {!needPlace && !here && <div className="row"><Button variant="ghost" onClick={() => order('near')}>{t('useHere')}</Button></div>}
      {needPlace && !here && !query.trim() ? (
        <>
          <p className="muted">{t('whereHint')}</p>
          <div className="row"><Button onClick={() => order('near')}>{t('useHere')}</Button></div>
        </>
      ) : <Loaded state={state}>
        {(all) => {
          // A station name also brings in the studios around that station, closest first.
          const station = stationPoint(query, all)
          const found = all.filter((s) => (!country || s.country === country) && (matches([s.name, s.city, s.station, s.features], query) || nearStation(station, s)))
          const from = here ?? station
          if (from) found.sort((a, b) => nearest(from, a) - nearest(from, b))
          return (
            <>
              <ResultBar count={found.length} unit="countStudios" sort={sort} sorts={['name', 'near']} onSort={order} />
              <ul className="events">
                {found.map((s) => (
                  <ResultCard key={s.id}
                    tile={<><b className="station">{s.station.replace(/駅$/, '')}</b><span>{t('stationMark')}</span></>}
                    title={<><span aria-hidden="true">{flag(s.country)}</span> {s.name}</>}
                    meta={<>{[s.city, s.features].filter(Boolean).join(' ・ ')}<Distance here={here} places={s.places} /></>}
                    source={<><ExternalLink href={s.source_url}>{t('sourcePage')}</ExternalLink> ・ {t('checkedOn')} {s.verified_on}</>}>
                    {action?.(s)}<ExternalLink className="btn ghost" href={s.booking_url}>{t('bookingPage')}</ExternalLink>
                    <ExternalLink className="btn ghost" href={mapSearch(`${s.station} 居酒屋`)}>{t('barsNearby')}</ExternalLink>
                  </ResultCard>
                ))}
                {!found.length && <li>{t('noResults')}</li>}
              </ul>
            </>
          )
        }}
      </Loaded>}
      <p className="row"><ExternalLink href={mapSearch(`${query} rehearsal studio スタジオ`)}>{t('mapSearch')}</ExternalLink>
        <ExternalLink href={mapSearch(`${query} 居酒屋`.trim())}>{t('barSearch')}</ExternalLink></p>
    </>
  )
}
