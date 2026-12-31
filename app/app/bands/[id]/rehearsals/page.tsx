'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useBand } from '@/components/band'
import { must, useLoad } from '@/components/data'
import { EventList } from '@/components/event-list'
import { RecordForm, type Values } from '@/components/form'
import { List, Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { Card } from '@/components/ui'
import { backend } from '@/lib/backend'
import type { Poll } from '@/lib/types'

export default function Rehearsals() {
  const { t, fail } = useApp()
  const { band, role } = useBand()
  const router = useRouter()
  const polls = useLoad(() => must<Poll[]>(backend().from('polls').select('*').eq('band_id', band.id).order('created_at', { ascending: false }).limit(20)), [band.id])
  async function create(v: Values) {
    try {
      const poll = await must<Poll>(backend().from('polls').insert({ band_id: band.id, title: String(v.title), event_type: String(v.type) }).select().single())
      router.push(`/app/polls/${poll.id}`)
    } catch (error) { fail(error); return false }
  }
  return (
    <>
      {role !== 'support' && (
        <Card title={t('polls')}>
          <Loaded state={polls}>
            {(items) => <List items={items} row={(p) => <><Link href={`/app/polls/${p.id}`}>{p.title}</Link><span className="muted">{p.status === 'OPEN' ? '' : t('confirmedPoll')}</span></>} />}
          </Loaded>
          <RecordForm submit={t('newPoll')} onSubmit={create} fields={[
            { name: 'title', label: t('title'), required: true, max: 120 },
            { name: 'type', label: t('type'), type: 'select', options: (['REHEARSAL', 'LIVE', 'OTHER'] as const).map((v) => ({ value: v, label: t(v) })) },
          ]} />
        </Card>
      )}
      <EventList type="REHEARSAL" />
    </>
  )
}
