'use client'
import { useState, type FormEvent } from 'react'
import { DatePicker, isPast, type Option } from '../date-picker'
import { useApp } from '../providers'
import { Button, Select } from '../ui'

const MAX = 20

/** Offer several rehearsal dates at once, picked from a calendar. */
export function AddDates({ onAdd }: { onAdd: (starts: string[], hours: number) => Promise<boolean | void> }) {
  const { t } = useApp()
  const [options, setOptions] = useState<Option[]>([])
  const [startTime, setStartTime] = useState('19:00')
  const [hours, setHours] = useState('2')
  const [busy, setBusy] = useState(false)

  async function add(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    // Wall-clock strings: the board reads them in the member's own time zone.
    if ((await onAdd(options.map((o) => `${o.date}T${o.time || startTime}`), Number(hours))) !== false) setOptions([])
    setBusy(false)
  }
  return (
    <details>
      <summary>{t('addSlot')}</summary>
      <form className="form" onSubmit={add}>
        <DatePicker value={options} max={MAX} startTime={startTime} onStartTime={setStartTime} onChange={setOptions} />
        <Select label={t('length')} value={hours} onChange={setHours} options={['1', '2', '3', '4', '6'].map((h) => ({ value: h, label: `${h}${t('hours')}` }))} />
        <div className="row"><Button type="submit" disabled={busy || options.length === 0 || options.some((o) => isPast(o, startTime))}>{t('addChosen')}</Button></div>
      </form>
    </details>
  )
}
