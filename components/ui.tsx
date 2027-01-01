'use client'
import { useId, useState, type ButtonHTMLAttributes, type ReactNode, useRef } from 'react'
import { useDismiss } from './dismiss'

export function Button({ variant = 'primary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  return <button type="button" {...props} className={`btn ${variant} ${props.className ?? ''}`} />
}

export function Card({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="card">
      {title && <div className="row between"><h2>{title}</h2>{action}</div>}
      {children}
    </section>
  )
}

export function Loading({ label }: { label: string }) {
  return <p className="loading" role="status"><span aria-hidden="true"><i /><i /><i /><i /></span>{label}</p>
}

export type Option = { value: string; label: string; short?: string }

/** Custom listbox so dropdowns match the service on every platform. */
export function Select({ label, value, options, onChange }: { label: string; value: string; options: Option[]; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  // Blur covers keyboard users; Safari does not focus a clicked button, so outside presses are watched too.
  useDismiss(box, () => setOpen(false))
  const current = options.find((o) => o.value === value)
  const step = (delta: number) => {
    const at = options.findIndex((o) => o.value === value)
    const next = options[Math.min(options.length - 1, Math.max(0, at + delta))]
    if (next) onChange(next.value)
  }
  return (
    <div ref={box} className="field select" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <span id={`${id}l`}>{label}</span>
      <button type="button" className="control" role="combobox" aria-expanded={open} aria-controls={`${id}list`} aria-labelledby={`${id}l ${id}v`}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1) }
          if (e.key === 'Escape') setOpen(false)
        }}>
        <span id={`${id}v`}>{current?.short ?? current?.label ?? ''}</span><span aria-hidden="true">▾</span>
      </button>
      {open && (
        <ul id={`${id}list`} role="listbox" aria-label={label}>
          {options.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === value}>
              <button type="button" onClick={() => { onChange(o.value); setOpen(false) }}>{o.label}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
