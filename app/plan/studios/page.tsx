'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Header } from '@/components/brand'
import { Catalog } from '@/components/catalog'
import { must } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { usePlanToken } from '@/components/plan-token'
import { useApp } from '@/components/providers'
import { Button } from '@/components/ui'
import { backend } from '@/lib/backend'
import { safeUrl } from '@/lib/domain/url'

/** The step after the date: choose studios near you as options of the plan. */
export default function ChooseStudio() {
  const manage = usePlanToken()
  const { t, fail, toast } = useApp()
  const router = useRouter()

  async function add(args: Record<string, unknown>) {
    try {
      await must(backend().rpc('plan_add', { p_manage: manage, ...args }))
      toast('saved'); router.push(`/plan#${manage}`)
    } catch (error) { fail(error); return false }
  }
  async function addTyped(v: Values) {
    const url = v.url ? safeUrl(String(v.url)) : ''
    if (url === null) { fail({ code: '23514' }); return false }
    return add({ p_label: String(v.name), p_url: url })
  }
  return (
    <>
      <Header />
      <main>
        {manage === '' ? <><h1>{t('noPlan')}</h1><Link href="/new">{t('makePoll')}</Link></> : manage && (
          <>
            <p><Link href={`/plan#${manage}`}>← {t('backToPlan')}</Link></p>
            <h1>{t('chooseStudio')}</h1>
            <Catalog needPlace action={(s) => <Button onClick={() => void add({ p_ref: s.id })}>{t('add')}</Button>} />
            <h2>{t('orType')}</h2>
            <RecordForm reset submit={t('add')} onSubmit={addTyped} fields={[
              { name: 'name', label: t('studioName'), required: true, max: 160 },
              { name: 'url', label: t('bookingUrl'), type: 'url', max: 500 },
            ]} />
          </>
        )}
      </main>
    </>
  )
}
