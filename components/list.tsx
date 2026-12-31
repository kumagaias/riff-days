'use client'
import { useEffect, type ReactNode } from 'react'
import { useApp } from './providers'
import { Loading } from './ui'

/** Loading, error and empty states shared by every data view. */
export function Loaded<T>({ state, children }: { state: { data?: T; error?: unknown }; children: (data: T) => ReactNode }) {
  const { t, fail } = useApp()
  useEffect(() => { if (state.error) fail(state.error) }, [state.error, fail])
  if (state.data !== undefined) return <>{children(state.data)}</>
  if (state.error) return <p className="warn">{t('errGeneric')}</p>
  return <Loading label={t('loading')} />
}

export function List<T>({ items, row }: { items: T[]; row: (item: T) => ReactNode }) {
  const { t } = useApp()
  if (!items.length) return <p className="muted">{t('empty')}</p>
  return <ul className="list">{items.map((item, i) => <li key={(item as { id?: string }).id ?? i}>{row(item)}</li>)}</ul>
}
