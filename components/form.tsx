'use client'
import { useState, type FormEvent } from 'react'
import { Button, Select, type Option } from './ui'

export type Field = {
  name: string
  label: string
  type?: 'text' | 'textarea' | 'number' | 'date' | 'time' | 'datetime-local' | 'checkbox' | 'select' | 'email' | 'password' | 'url'
  options?: Option[]
  required?: boolean
  max?: number; autoComplete?: string
}
export type Values = Record<string, string | boolean>

/** One form for every record: fields in, plain values out. */
export function RecordForm({ fields, initial, submit, onSubmit, reset }: {
  fields: Field[]
  initial?: Values
  submit: string
  onSubmit: (values: Values) => Promise<boolean | void>
  reset?: boolean
}) {
  const start = () => Object.fromEntries(fields.map((f) => [f.name, initial?.[f.name] ?? (f.type === 'checkbox' ? false : f.options?.[0]?.value ?? '')]))
  const [values, setValues] = useState<Values>(start)
  const [busy, setBusy] = useState(false)
  const set = (name: string, value: string | boolean) => setValues((v) => ({ ...v, [name]: value }))

  async function handle(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      if ((await onSubmit(values)) !== false && reset) setValues(start())
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handle} className="form">
      {fields.map((f) => {
        const value = values[f.name]
        if (f.type === 'select') {
          return <Select key={f.name} label={f.label} value={String(value)} options={f.options ?? []} onChange={(v) => set(f.name, v)} />
        }
        if (f.type === 'checkbox') {
          return (
            <label key={f.name} className="check">
              <input type="checkbox" checked={Boolean(value)} required={f.required} onChange={(e) => set(f.name, e.target.checked)} />
              <span>{f.label}</span>
            </label>
          )
        }
        const common = {
          value: String(value), required: f.required, className: 'control', autoComplete: f.autoComplete,
          onChange: (e: { target: { value: string } }) => set(f.name, e.target.value),
        }
        return (
          <label key={f.name} className={f.type === 'textarea' ? 'field wide' : 'field'}>
            <span>{f.label}</span>
            {f.type === 'textarea'
              ? <textarea rows={f.max && f.max > 4000 ? 14 : 4} maxLength={f.max} {...common} />
              : <input type={f.type ?? 'text'} maxLength={f.max} {...common} />}
          </label>
        )
      })}
      <div className="row"><Button type="submit" disabled={busy}>{submit}</Button></div>
    </form>
  )
}
