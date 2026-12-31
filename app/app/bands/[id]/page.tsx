'use client'
import { useBand } from '@/components/band'
import { must } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { PracticeNext } from '@/components/practice'
import { useApp } from '@/components/providers'
import { Tasks } from '@/components/tasks'
import { Card } from '@/components/ui'
import { backend } from '@/lib/backend'

export default function BandOverview() {
  const { t, toast, fail } = useApp()
  const { band, admin, role, reload } = useBand()
  async function save(v: Values) {
    try {
      await must(backend().from('bands').update({ ...v, formed_on: v.formed_on || null }).eq('id', band.id))
      toast('saved'); reload()
    } catch (error) { fail(error); return false }
  }
  const fields = [
    { name: 'name', label: t('bandName'), required: true, max: 80 },
    { name: 'genres', label: t('genres'), max: 200 },
    { name: 'area', label: t('area'), max: 100 },
    { name: 'formed_on', label: t('formedOn'), type: 'date' as const },
    { name: 'concept', label: t('concept'), type: 'textarea' as const, max: 1000 },
    { name: 'name_origin', label: t('nameOrigin'), type: 'textarea' as const, max: 1000 },
  ]
  return (
    <>
      {role !== 'support' && <><PracticeNext bandId={band.id} /><Tasks bandId={band.id} /></>}
      <Card title={t('overview')}>
        {admin
          ? <RecordForm key={band.id} fields={fields} initial={{ ...band, formed_on: band.formed_on ?? '' }} submit={t('save')} onSubmit={save} />
          : <p>{[band.genres, band.area, band.concept].filter(Boolean).join(' ・ ') || t('empty')}</p>}
      </Card>
    </>
  )
}
