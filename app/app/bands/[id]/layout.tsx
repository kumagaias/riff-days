import type { ReactNode } from 'react'
import { BandRoom } from '@/components/band'

export default function Layout({ children }: { children: ReactNode }) {
  return <BandRoom>{children}</BandRoom>
}
