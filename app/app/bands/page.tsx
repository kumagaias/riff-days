'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { must, useLoad } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { List, Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { Card } from '@/components/ui'
import { backend } from '@/lib/backend'
import { myBands } from '@/lib/queries'

export default function Bands() {
  const { t, fail } = useApp()
  const { profile } = useSession()
  const router = useRouter()
  const state = useLoad(() => myBands(profile.id), [profile.id])
  async function create(v: Values) {
    try {
      const id = await must<string>(backend().rpc('create_band', { p_name: String(v.name).trim() }))
      router.push(`/app/bands/${id}`)
    } catch (error) { fail(error); return false }
  }
  return (
    <>
      <h1>{t('bands')}</h1>
      <Card>
        <Loaded state={state}>
          {(bands) => <List items={bands} row={(b) => <><Link href={`/app/bands/${b.id}`}>{b.name}</Link><span className="muted">{t(b.role)}</span></>} />}
        </Loaded>
      </Card>
      <Card title={t('newBand')}>
        <RecordForm fields={[{ name: 'name', label: t('bandName'), required: true, max: 80 }]} submit={t('create')} onSubmit={create} />
      </Card>
    </>
  )
}
