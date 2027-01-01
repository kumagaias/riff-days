'use client'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Header } from '@/components/brand'
import { must } from '@/components/data'
import { DatePicker, isPast, type Option } from '@/components/date-picker'
import { useApp } from '@/components/providers'
import { Button, Select } from '@/components/ui'
import { backend } from '@/lib/backend'

const MAX_DATES = 20

/** Make a date poll without an account. */
export default function NewPoll() {
  const { t, fail } = useApp()
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [options, setOptions] = useState<Option[]>([])
  const [startTime, setStartTime] = useState('19:00')
  const [hours, setHours] = useState('2')
  const [busy, setBusy] = useState(false)

  async function create(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      // A date and time without a zone is read as the visitor's own clock.
      const starts = options.map((o) => new Date(`${o.date}T${o.time || startTime}`).toISOString())
      const manage = await must<string>(backend().rpc('plan_create', { p_title: title.trim(), p_starts: starts, p_hours: Number(hours) }))
      router.push(`/plan#${manage}`)
    } catch (error) { fail(error); setBusy(false) }
  }
  return (
    <>
      <Header />
      <main className="poll-new">
        <h1>{t('newPollTitle')}</h1>
        <p className="muted">{t('newPollLead')}</p>
        <form className="form" onSubmit={create}>
          <label className="field wide">
            <span>{t('pollName')}</span>
            <input className="control" required maxLength={80} value={title} placeholder={t('pollNameHint')} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <DatePicker value={options} max={MAX_DATES} startTime={startTime} onStartTime={setStartTime} onChange={setOptions} />
          <Select label={t('length')} value={hours} onChange={setHours}
            options={['1', '2', '3', '4', '6'].map((h) => ({ value: h, label: `${h}${t('hours')}` }))} />
          <div className="row"><Button type="submit" disabled={busy || options.length === 0 || options.some((o) => isPast(o, startTime))}>{t('makePoll')}</Button></div>
        </form>
      </main>
    </>
  )
}
