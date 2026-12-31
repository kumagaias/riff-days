import type { ReactNode } from 'react'

// The token is in the address: keep these pages out of search results and referrers.
export const metadata = { robots: { index: false }, referrer: 'no-referrer' as const }

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
