'use client'
import Link from 'next/link'
import { backend } from '@/lib/backend'
import { dropPlan, myPlans } from '@/lib/domain/my-plans'
import { openPolls } from '@/lib/queries'
import { must, useLoad } from './data'
import type { PlanData } from './plan'
import { useApp } from './providers'
import { Card } from './ui'

type Open = { href: string; title: string; answered: number }

/** Band date polls and this browser's plans that are still collecting answers. */
async function collecting(): Promise<Open[]> {
  const band = (await openPolls()).map((p) => ({
    href: `/app/polls/${p.id}`, title: p.title,
    answered: new Set(p.poll_slots.flatMap((s) => s.poll_votes.map((v) => v.user_id))).size,
  }))
  const own = await Promise.all(myPlans(window.localStorage).map(async (manage) => {
    try {
      const plan = await must<PlanData>(backend().rpc('plan_get', { p_manage: manage }))
      if (plan.chosen_slot || (plan.deadline && new Date(plan.deadline) <= new Date())) return null
      return { href: `/plan#${manage}`, title: plan.title, answered: new Set(plan.slots.flatMap((s) => s.answers.map((a) => a.name))).size }
    } catch (error) {
      // A deleted or claimed plan is gone for good.
      if ((error as { message?: string }).message === 'LINK_INVALID') dropPlan(window.localStorage, manage)
      return null
    }
  }))
  return [...band, ...own.filter((x) => x !== null)]
}

export function OpenPlans() {
  const { t } = useApp()
  const open = useLoad(collecting, [])
  if (!open.data?.length) return null
  return (
    <Card title={t('openPlans')}>
      <ul className="list">
        {open.data.map((p) => (
          <li key={p.href}>
            <Link href={p.href}>{p.title}</Link>
            <span className="muted">{t('answered')} {p.answered}{t('people')}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
