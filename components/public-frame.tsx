'use client'
import { useSyncExternalStore, type ReactNode } from 'react'
import { Header } from './brand'
import { AppShell } from './session'

const never = () => () => {}
const signedHint = () => window.localStorage.getItem('riffdays.user') !== null

/** Whether this browser was signed in last time; false while prerendering. */
export const useSignedIn = () => useSyncExternalStore(never, signedHint, () => false)

/** A public page that keeps the sidebar for someone who is signed in. */
export function PublicFrame({ children }: { children: ReactNode }) {
  const signed = useSignedIn()
  const plain = <><Header /><main>{children}</main></>
  return signed ? <AppShell fallback={plain}>{children}</AppShell> : plain
}
