'use client'
import type { ReactNode } from 'react'
import { bestDate, type BoardSlot } from '@/lib/domain/board'
import type { PlanData } from './plan'
import { useApp } from './providers'
import { SlotWhen, useSlotName } from './slot-when'

const MARK = { yes: '○', maybe: '△', no: '×' } as const

/** How many can make each date, then who said what. */
export function PlanResults({ plan, action }: { plan: PlanData; action?: (slot: BoardSlot) => ReactNode }) {
  const { t } = useApp()
  const slotName = useSlotName()
  const best = bestDate(plan.slots)
  const names = [...new Set(plan.slots.flatMap((s) => s.answers.map((a) => a.name)))]
  return (
    <section className="card">
      <h2>{t('results')}</h2>
      <p className="muted">{names.length ? `${t('answered')} ${names.length}${t('people')}` : t('noAnswers')}</p>
      <ul className="dates">
        {plan.slots.map((s) => (
          <li key={s.id} className={s.id === best ? 'best' : undefined}>
            <div className="when">
              <SlotWhen slot={s} />
              {s.id === best && <em>{t('best')}</em>}
            </div>
            <p className="tally">
              {(['yes', 'maybe', 'no'] as const).map((a) => <span key={a}>{MARK[a]} <strong>{s.answers.filter((x) => x.a === a).length}</strong>{t('people')}</span>)}
            </p>
            {action && <div className="row">{action(s)}</div>}
          </li>
        ))}
      </ul>
      {names.length > 0 && (
        <div className="scroll">
          <table className="matrix">
            <thead><tr><th scope="col">{t('nameHead')}</th>{plan.slots.map((s) => <th key={s.id} scope="col">{slotName(s)}</th>)}</tr></thead>
            <tbody>
              {names.map((name) => (
                <tr key={name}><th scope="row">{name}</th>{plan.slots.map((s) => {
                  const answer = s.answers.find((x) => x.name === name)
                  return <td key={s.id}>{answer ? MARK[answer.a] : '—'}{answer?.note && <small>{answer.note}</small>}</td>
                })}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ul className="list">{plan.comments.map((c, i) => <li key={i}><span><strong>{c.name}</strong> {c.comment}</span></li>)}</ul>
    </section>
  )
}
