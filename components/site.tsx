'use client'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { Footer } from './footer'

// Signed-in screens have their own bottom bar, and the stage view uses the whole screen.
const WITHOUT = ['/app', '/offline']

export function Site({ children }: { children: ReactNode }) {
  const path = usePathname() ?? '/'
  return <>{children}{!WITHOUT.some((p) => path === p || path.startsWith(`${p}/`)) && <Footer />}</>
}
