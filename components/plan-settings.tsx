'use client'
import { mapSearch } from '@/lib/domain/links'
import { formatDateTime } from '@/lib/domain/time'
import { safeUrl } from '@/lib/domain/url'
import { Catalog, ShowPicker } from './catalog'
import { RecordForm, type Values } from './form'
import { ExternalLink, type PlanData } from './plan'
import { useApp } from './providers'
import { Button } from './ui'

/** What only the organizer can change: options, the deadline, and removing the plan. */
export function PlanSettings({ plan, call, onDelete }: {
  plan: PlanData
  call: (fn: string, args: Record<string, unknown>) => Promise<false | undefined>
  onDelete: () => Promise<void>
}) {
  const { t, locale, fail, confirm } = useApp()
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone

  async function addTyped(v: Values) {
    const url = v.url ? safeUrl(String(v.url)) : ''
    if (url === null) { fail({ code: '23514' }); return false }
    return call('plan_add', { p_label: String(v.name), p_url: url })
  }
  return (
    <>
      <details className="card">
        <summary>{t('addOption')}</summary>
        <h3>{t('fromCatalog')}</h3>
        <Catalog action={(s) => <Button onClick={() => call('plan_add', { p_ref: s.id })}>{t('add')}</Button>} />
        <h3>{t('orType')}</h3>
        <RecordForm reset submit={t('add')} onSubmit={addTyped} fields={[
          { name: 'name', label: t('studioName'), required: true, max: 160 },
          { name: 'url', label: t('bookingUrl'), type: 'url', max: 500 },
        ]} />
        <p><ExternalLink href={mapSearch('rehearsal studio スタジオ')}>{t('mapSearch')}</ExternalLink></p>
      </details>
      <details className="card">
        <summary>{t('addEventOption')}</summary>
        <ShowPicker action={(e) => <Button onClick={() => call('plan_add', { p_ref: e.id, p_kind: 'event' })}>{t('add')}</Button>} />
      </details>
      <details className="card">
        <summary>{t('deadline')}{plan.deadline && `: ${formatDateTime(plan.deadline, locale, zone)}`}</summary>
        <RecordForm submit={t('setDeadline')} onSubmit={(v) => call('plan_deadline', { p_deadline: new Date(String(v.at)).toISOString() })}
          fields={[{ name: 'at', label: t('deadline'), type: 'datetime-local', required: true }]} />
        {plan.deadline && <Button variant="ghost" onClick={() => call('plan_deadline', { p_deadline: null })}>{t('clearDeadline')}</Button>}
      </details>
      <div className="row end">
        <Button variant="danger" onClick={async () => { if (await confirm(t('deletePlanWarn'))) await onDelete() }}>{t('deletePlan')}</Button>
      </div>
    </>
  )
}
