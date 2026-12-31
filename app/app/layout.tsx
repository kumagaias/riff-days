import type { ReactNode } from 'react'
import { AppShell } from '@/components/session'

export const metadata = { robots: { index: false } }

// Rendered per request: prerendering every signed-in screen pushes the adapter's
// static-file routing rule past what the Amplify edge accepts.
export const dynamic = 'force-dynamic'

export default function Layout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>
}
