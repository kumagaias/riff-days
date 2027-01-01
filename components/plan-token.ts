'use client'
import { useEffect, useSyncExternalStore } from 'react'

const STORE = 'riffdays.plan'
const subscribe = (fn: () => void) => { window.addEventListener('hashchange', fn); return () => window.removeEventListener('hashchange', fn) }
// The management token stays in the fragment, which browsers never send to a server.
// A copy in this tab survives the trip through sign-in.
const readToken = () => window.location.hash.slice(1) || window.sessionStorage.getItem(STORE) || ''

/** The organizer's token: null before hydration, '' when there is none. */
export function usePlanToken() {
  const manage = useSyncExternalStore(subscribe, readToken, () => null)
  useEffect(() => { if (manage) window.sessionStorage.setItem(STORE, manage) }, [manage])
  return manage
}

export const forgetPlanToken = () => window.sessionStorage.removeItem(STORE)
