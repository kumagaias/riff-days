'use client'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Header } from '@/components/brand'
import { must } from '@/components/data'
import { useApp } from '@/components/providers'
import { Button, Select } from '@/components/ui'
import { backend } from '@/lib/backend'

const MAX_DATES = 20

/** Make a date poll without an account. */
export default function NewPoll() {
  const { t, fail } = useApp()
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [dates, setDates] = useState([''])
  const [hours, setHours] = useState('2')
  const [busy, setBusy] = useState(false)

  async function create(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      // datetime-local is the visitor's own clock; Date reads it the same way.
      const starts = dates.filter(Boolean).map((d) => new Date(d).toISOString())
      const manage = await must<string>(backend().rpc('plan_create', { p_title: title.trim(), p_starts: starts, p_hours: Number(hours) }))
      router.push(`/plan#${manage}`)
    } catch (error) { fail(error); setBusy(false) }
  }
  // Each added date starts as the previous one, so a week later is two taps.
  const add = () => setDates((d) => [...d, d.at(-1) ?? ''])

  return (
    <>
      <Header />
      <main>
        <h1>{t('newPollTitle')}</h1>
        <p className="muted">{t('newPollLead')}</p>
        <form className="form" onSubmit={create}>
          <label className="field wide">
            <span>{t('pollName')}</span>
            <input className="control" required maxLength={80} value={title} placeholder={t('pollNameHint')} onChange={(e) => setTitle(e.target.value)} />
          </label>
          {dates.map((value, i) => (
            <label key={i} className="field wide">
              <span>{t('candidate')} {i + 1}</span>
              <input className="control" type="datetime-local" required={i === 0} value={value}
                onChange={(e) => setDates((d) => d.map((old, j) => (j === i ? e.target.value : old)))} />
            </label>
          ))}
          <div className="row">
            <Button variant="ghost" disabled={dates.length >= MAX_DATES} onClick={add}>{t('addCandidate')}</Button>
          </div>
          <Select label={t('length')} value={hours} onChange={setHours}
            options={['1', '2', '3', '4', '6'].map((h) => ({ value: h, label: `${h}${t('hours')}` }))} />
          <div className="row"><Button type="submit" disabled={busy}>{t('makePoll')}</Button></div>
        </form>
      </main>
    </>
  )
}
