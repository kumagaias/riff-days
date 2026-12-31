'use client'
import { useEffect, useState } from 'react'
import type { SavedSet } from '@/lib/domain/offline'
import { Chart } from './chart'
import { useApp } from './providers'
import { Button, Select } from './ui'

export type StageItem = SavedSet['items'][number]

/** Full-screen set view shared by the online, offline and demo pages. */
export function Stage({ items, extra }: { items: StageItem[]; extra?: React.ReactNode }) {
  const { t, toast } = useApp()
  const [at, setAt] = useState(0)
  const [size, setSize] = useState(20)
  const [light, setLight] = useState(false)
  const [awake, setAwake] = useState<WakeLockSentinel | null>(null)
  const item = items[Math.min(at, items.length - 1)]

  useEffect(() => () => void awake?.release(), [awake])

  async function keepAwake() {
    if (awake) { setAwake(null); return }
    try { setAwake(await navigator.wakeLock.request('screen')) } catch { toast('unsupported') }
  }
  if (!item) return <p className="muted">{t('empty')}</p>
  return (
    <div className={light ? 'stage light' : 'stage'}>
      <div className="row noprint">
        <Select label={t('contents')} value={String(at)} onChange={(v) => setAt(Number(v))}
          options={items.map((i, n) => ({ value: String(n), label: `${n + 1}. ${i.title}` }))} />
        <Button variant="ghost" aria-label={t('smaller')} onClick={() => setSize((s) => Math.max(14, s - 2))}>A−</Button>
        <Button variant="ghost" aria-label={t('bigger')} onClick={() => setSize((s) => Math.min(40, s + 2))}>A+</Button>
        <Button variant="ghost" onClick={() => setLight(!light)}>{t('theme')}</Button>
        <Button variant="ghost" aria-pressed={Boolean(awake)} onClick={keepAwake}>{t('keepAwake')}</Button>
        <Button variant="ghost" onClick={() => window.print()}>{t('print')}</Button>
        {extra}
      </div>
      <h1>{at + 1}. {item.title}</h1>
      <Chart text={item.lyrics} size={size} />
      {item.notes && <p className="muted">{item.notes}</p>}
      <div className="pager">
        <Button variant="ghost" disabled={at === 0} onClick={() => setAt(at - 1)}>← {t('prev')}</Button>
        <Button disabled={at >= items.length - 1} onClick={() => setAt(at + 1)}>{t('next')} →</Button>
      </div>
    </div>
  )
}
