'use client'
import { useState } from 'react'
import { must, useLoad } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { List, Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { Button, Card } from '@/components/ui'
import { backend } from '@/lib/backend'
import { safeUrl } from '@/lib/domain/url'
import type { Studio } from '@/lib/types'

export default function Studios() {
  const { t, fail, confirm } = useApp()
  const { profile } = useSession()
  const [filter, setFilter] = useState<Values>({})
  const state = useLoad(() => must<Studio[]>(backend().from('studios').select('*').order('name').limit(100)), [])
  const match = (s: Studio) =>
    `${s.name} ${s.area} ${s.station} ${s.equipment}`.toLowerCase().includes(String(filter.q ?? '').toLowerCase())
    && (!filter.price || (s.price_per_hour !== null && s.price_per_hour <= Number(filter.price)))
    && (!filter.capacity || (s.capacity !== null && s.capacity >= Number(filter.capacity)))
    && (!filter.solo || s.solo_practice)

  async function add(v: Values) {
    const urls = Object.fromEntries((['website_url', 'booking_url', 'source_url'] as const).map((k) => [k, v[k] ? safeUrl(String(v[k])) : null]))
    if (Object.entries(urls).some(([k, url]) => v[k] && !url)) { fail({ code: '23514' }); return false }
    try {
      await must(backend().from('studios').insert({
        name: String(v.name), area: String(v.area), station: String(v.station), equipment: String(v.equipment), solo_practice: Boolean(v.solo_practice),
        price_per_hour: v.price ? Number(v.price) : null, capacity: v.capacity ? Number(v.capacity) : null, ...urls,
      }))
      state.reload()
    } catch (error) { fail(error); return false }
  }
  const link = (url: string | null, label: string) => url && safeUrl(url) && <a className="btn ghost" href={safeUrl(url)!} target="_blank" rel="noopener noreferrer">{label}</a>

  return (
    <>
      <h1>{t('studios')}</h1>
      <p className="muted">{t('noAvailability')}</p>
      <Card title={t('search')}>
        <RecordForm submit={t('search')} onSubmit={async (v) => setFilter(v)} fields={[
          { name: 'q', label: `${t('area')} / ${t('station')} / ${t('equipment')}` },
          { name: 'price', label: t('price'), type: 'number' },
          { name: 'capacity', label: t('capacity'), type: 'number' },
          { name: 'solo', label: t('solo'), type: 'checkbox' },
        ]} />
      </Card>
      <Card>
        <Loaded state={state}>
          {(studios) => <List items={studios.filter(match)} row={(s) => (
            <>
              <span>{s.name}<br /><span className="muted">
                {[s.area, s.station, s.price_per_hour !== null && `¥${s.price_per_hour}/h`, s.capacity && `${t('capacity')} ${s.capacity}`, s.equipment, s.solo_practice && t('solo'),
                  t(s.data_kind === 'demo' ? 'demoData' : 'userData'), s.verified_on && `${t('verified')} ${s.verified_on}`].filter(Boolean).join(' ・ ')}
              </span></span>
              <span className="row">
                {link(s.website_url, t('officialSite'))}{link(s.booking_url, t('booking'))}{link(s.source_url, t('sourceUrl'))}
                {s.owner_id === profile.id && <Button variant="danger" onClick={async () => {
                  if (!(await confirm(t('confirmRemove')))) return
                  try { await must(backend().from('studios').delete().eq('id', s.id)); state.reload() } catch (error) { fail(error) }
                }}>{t('remove')}</Button>}
              </span>
            </>
          )} />}
        </Loaded>
      </Card>
      <Card title={t('addStudio')}>
        <RecordForm reset submit={t('add')} onSubmit={add} fields={[
          { name: 'name', label: t('title'), required: true, max: 120 },
          { name: 'area', label: t('area'), max: 80 }, { name: 'station', label: t('station'), max: 80 },
          { name: 'price', label: t('price'), type: 'number' }, { name: 'capacity', label: t('capacity'), type: 'number' },
          { name: 'equipment', label: t('equipment'), max: 500 },
          { name: 'website_url', label: t('officialSite'), type: 'url' }, { name: 'booking_url', label: t('booking'), type: 'url' }, { name: 'source_url', label: t('sourceUrl'), type: 'url' },
          { name: 'solo_practice', label: t('solo'), type: 'checkbox' },
        ]} />
      </Card>
    </>
  )
}
