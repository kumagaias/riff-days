'use client'
import { useCallback, useEffect, useState, type DependencyList } from 'react'

type Result = { data: unknown; error: unknown }

/** Unwraps a Data API or auth result, throwing its error. */
export async function must<T>(query: PromiseLike<Result>): Promise<T> {
  const { data, error } = await query
  if (error) throw error
  return data as T
}

export function useLoad<T>(load: () => Promise<T>, deps: DependencyList) {
  const [state, setState] = useState<{ data?: T; error?: unknown }>({})
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let live = true
    load().then(
      (data) => { if (live) setState({ data }) },
      (error: unknown) => { if (live) setState({ error }) },
    )
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])
  const reload = useCallback(() => setTick((n) => n + 1), [])
  return { ...state, reload }
}
