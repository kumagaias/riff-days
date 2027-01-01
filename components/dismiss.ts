'use client'
import { useEffect, type RefObject } from 'react'

/** A popup closes on a press outside it and on Escape. `close` must be safe to call when already closed. */
export function useDismiss(ref: RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    const outside = (e: Event) => { if (!ref.current?.contains(e.target as Node)) close() }
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  })
}
