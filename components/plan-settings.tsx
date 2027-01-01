'use client'
import { formatDateTime } from '@/lib/domain/time'
import { RecordForm } from './form'
import type { PlanData } from './plan'
import { useApp } from './providers'
import { Button } from './ui'

/** What only the organizer can change: the deadline and removing the plan. */
export function PlanSettings({ plan, call, onDelete }: {
  plan: PlanData
  call: (fn: string, args: Record<string, unknown>) => Promise<false | undefined>
  onDelete: () => Promise<void>
}) {
  const { t, locale, confirm } = useApp()
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone

  return (
    <>
      <section className="card">
        {plan.deadline && <p><strong>{t('deadline')}: {formatDateTime(plan.deadline, locale, zone)}</strong></p>}
        <h2>{t('deadline')}</h2>
        <div className="chips" role="group" aria-label={t('deadline')}>
          {([[1, 'in1day'], [3, 'in3days'], [7, 'in1week']] as const).map(([days, key]) => (
            <button key={key} type="button" className="chip" onClick={() => void call('plan_deadline', { p_deadline: new Date(Date.now() + days * 86_400_000).toISOString() })}>{t(key)}</button>
          ))}
        </div>
        <RecordForm submit={t('setDeadline')} onSubmit={(v) => call('plan_deadline', { p_deadline: new Date(String(v.at)).toISOString() })}
          fields={[{ name: 'at', label: t('exactDeadline'), type: 'datetime-local', required: true }]} />
        {plan.deadline && <Button variant="ghost" onClick={() => call('plan_deadline', { p_deadline: null })}>{t('clearDeadline')}</Button>}
      </section>
      <div className="row end">
        <Button variant="danger" onClick={async () => { if (await confirm(t('deletePlanWarn'))) await onDelete() }}>{t('deletePlan')}</Button>
      </div>
    </>
  )
}
