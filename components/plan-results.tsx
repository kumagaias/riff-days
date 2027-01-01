'use client'
import type { ReactNode } from 'react'
import { bestDate, type BoardSlot } from '@/lib/domain/board'
import type { PlanData } from './plan'
import { useApp } from './providers'
import { SlotWhen } from './slot-when'

const MARK = { yes: '○', maybe: '△', no: '×' } as const

/** How many can make each date, then who said what. */
export function PlanResults({ plan, action }: { plan: PlanData; action?: (slot: BoardSlot) => ReactNode }) {
  const { t } = useApp()
  const best = bestDate(plan.slots)
  const names = [...new Set(plan.slots.flatMap((s) => s.answers.map((a) => a.name)))]
  return (
    <section className="card">
      <h2>{t('results')}</h2>
      <p className="muted">{names.length ? `${t('answered')} ${names.length}${t('people')}` : t('noAnswers')}</p>
      <table className="tallies">
        <thead>
          <tr>
            <th scope="col">{t('dateHead')}</th>
            {(['yes', 'maybe', 'no'] as const).map((a) => <th key={a} scope="col">{MARK[a]}</th>)}
          </tr>
        </thead>
        <tbody>
          {plan.slots.map((s) => (
            <tr key={s.id} className={s.id === best ? 'best' : undefined}>
              <th scope="row">
                <div className="when">
                  <SlotWhen slot={s} />
                  {s.id === best && <em>{t('best')}</em>}
                </div>
                {action?.(s)}
              </th>
              {(['yes', 'maybe', 'no'] as const).map((a) => {
                const who = s.answers.filter((x) => x.a === a)
                return (
                  <td key={a}>
                    <strong>{who.length}</strong>
                    {who.map((x, i) => <small key={i}>{x.name}{x.note && <span className="muted"> {x.note}</span>}</small>)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="list">{plan.comments.map((c, i) => <li key={i}><span><strong>{c.name}</strong> {c.comment}</span></li>)}</ul>
    </section>
  )
}
