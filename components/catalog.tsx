'use client'
import { useState, type ReactNode } from 'react'
import { backend } from '@/lib/backend'
import { mapSearch, matches } from '@/lib/domain/links'
import { must, useLoad } from './data'
import { Loaded } from './list'
import { ExternalLink } from './plan'
import { useApp } from './providers'

export type CatalogStudio = { id: string; country: string; city: string; station: string; name: string; features: string; booking_url: string; source_url: string; verified_on: string }

/** Curated studios with their sources. No availability: that stays on the official page. */
export function Catalog({ action }: { action?: (s: CatalogStudio) => ReactNode }) {
  const { t } = useApp()
  const [query, setQuery] = useState('')
  const state = useLoad(() => must<CatalogStudio[]>(backend().from('catalog_studios').select('*').order('name').limit(200)), [])
  return (
    <>
      <label className="field"><span>{t('keyword')}</span><input className="control" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <Loaded state={state}>
        {(all) => {
          const found = all.filter((s) => matches([s.name, s.city, s.station, s.features], query))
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
