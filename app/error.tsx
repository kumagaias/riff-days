'use client'
import { Fallback } from '@/components/fallback'

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <Fallback message="errGeneric" retry={reset} />
}
