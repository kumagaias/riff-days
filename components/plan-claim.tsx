'use client'
import Link from 'next/link'
import { useState } from 'react'
import { backend } from '@/lib/backend'
import { myBands } from '@/lib/queries'
import { must, useLoad } from './data'
import { useApp } from './providers'
import { Button, Select } from './ui'

/** The signed-in user's bands, or null when signed out. */
export async function signedInBands() {
  const { data } = await backend().auth.getSession()
  return data.session?.user ? myBands(data.session.user.id) : null
}

export async function signedInCountry() {
  const { data } = await backend().auth.getSession()
  if (!data.session?.user) return ''
  const row = await must<{ country?: string } | null>(backend().from('profiles').select('country').eq('id', data.session.user.id).maybeSingle())
  return row?.country ?? ''
}

/** Only owners and admins may add a band's events. */
async function adminBands() {
  const bands = await signedInBands()
  return bands?.filter((b) => b.role === 'owner' || b.role === 'admin') ?? null
}

/** After the plan is decided, move it into one of your bands. */
export function Claim({ manage, onDone }: { manage: string; onDone: () => void }) {
  const { t, fail } = useApp()
  const [band, setBand] = useState('')
  const state = useLoad(adminBands, [])
  const bands = state.data
  const target = band || bands?.[0]?.id || ''
  async function save() {
    try { await must(backend().rpc('plan_claim', { p_manage: manage, p_band: target })); onDone() } catch (error) { fail(error) }
  }
  return (
    <section className="card">
      <h2>{t('saveToBand')}</h2>
      <p className="muted">{t('saveToBandWhy')}</p>
      {bands === null && <Link className="btn primary" href="/auth?next=/plan">{t('signInToSave')}</Link>}
      {bands && !bands.length && <Link className="btn primary" href="/app/bands">{t('newBand')}</Link>}
      {!!bands?.length && (
        <div className="row">
          <Select label={t('pickBand')} value={target} onChange={setBand} options={bands.map((b) => ({ value: b.id, label: b.name }))} />
          <Button onClick={save}>{t('saveToBand')}</Button>
        </div>
      )}
    </section>
  )
}
