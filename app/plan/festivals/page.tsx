'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Header } from '@/components/brand'
import { ShowPicker } from '@/components/catalog'
import { must } from '@/components/data'
import { usePlanToken } from '@/components/plan-token'
import { useApp } from '@/components/providers'
import { Button } from '@/components/ui'
import { backend } from '@/lib/backend'

/** Choose a festival or show as an option of the organizer's plan. */
export default function AddFestival() {
  const manage = usePlanToken()
  const { t, fail, toast } = useApp()
  const router = useRouter()

  async function add(ref: string) {
    try {
      await must(backend().rpc('plan_add', { p_manage: manage, p_ref: ref, p_kind: 'event' }))
      toast('saved'); router.push(`/plan#${manage}`)
    } catch (error) { fail(error) }
  }
  return (
    <>
      <Header />
      <main>
        {manage === '' ? <><h1>{t('noPlan')}</h1><Link href="/new">{t('makePoll')}</Link></> : manage && (
          <>
            <p><Link href={`/plan#${manage}`}>← {t('backToPlan')}</Link></p>
            <h1>{t('addEventOption')}</h1>
            <ShowPicker action={(e) => <Button onClick={() => void add(e.id)}>{t('add')}</Button>} />
          </>
        )}
      </main>
    </>
  )
}
