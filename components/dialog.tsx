'use client'
import { useEffect, useRef, type ReactNode } from 'react'

export function Dialog({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); previous?.focus() }
  }, [])
  return (
    // A stray press must not throw away what has been typed.
    <div className="backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && ![...e.currentTarget.querySelectorAll('input')].some((i) => i.value)) onClose() }}>
      <div ref={ref} className="dialog card" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>{children}</div>
    </div>
  )
}
