'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Header } from '@/components/brand'
import { must, useLoad } from '@/components/data'
import { Loaded } from '@/components/list'
import { Candidates, Decided, type PlanData } from '@/components/plan'
import { Claim } from '@/components/plan-claim'
import { PlanResults } from '@/components/plan-results'
import { PlanSettings } from '@/components/plan-settings'
import { PlanTitle } from '@/components/plan-title'
import { forgetPlanToken, usePlanToken } from '@/components/plan-token'
import { useApp } from '@/components/providers'
import { Button } from '@/components/ui'
import { backend } from '@/lib/backend'

/** The organizer's page of an account-free plan. */
export default function Plan() {
  const manage = usePlanToken()
  const { t, fail, toast } = useApp()
  const [claimed, setClaimed] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const state = useLoad(async () => (manage
    ? must<PlanData & { token: string }>(backend().rpc('plan_get', { p_manage: manage }))
    : null), [manage])

  async function run(action: () => Promise<unknown>) {
    try { await action(); state.reload() } catch (error) { fail(error); return false }
  }
  const call = (fn: string, args: Record<string, unknown>) => run(() => must(backend().rpc(fn, { p_manage: manage, ...args })))
  async function copy(text: string) {
    await navigator.clipboard?.writeText(text).then(() => toast('copied'), () => {})
  }

  const dead = (state.error as { message?: string } | undefined)?.message === 'LINK_INVALID'
  return (
    <>
      <Header />
      <main>
        {deleted ? <><h1>{t('planDeleted')}</h1><Link href="/new">{t('makePoll')}</Link></>
          : claimed ? <><h1>{t('savedToBand')}</h1><Link className="btn primary" href="/app">{t('home')}</Link></>
          : manage === '' || dead ? <><h1>{t(dead ? 'linkDead' : 'noPlan')}</h1><Link href="/new">{t('makePoll')}</Link></>
          : state.error && !state.data ? <><p className="warn">{t('errGeneric')}</p><Button onClick={state.reload}>{t('retry')}</Button></>
          : (
            <Loaded state={state}>
              {(plan) => {
                if (!plan) return null
                const answer = `${window.location.origin}/p/${plan.token}`
                return (
                  <>
                    <PlanTitle title={plan.title} onRename={(title) => call('plan_rename', { p_title: title })} />
                    <p className="muted">{t('manageWarn')}</p>
                    <Decided plan={plan} />
                    {plan.chosen_slot && <div className="row"><Link className="btn primary" href={`/plan/studios#${manage}`}>{t('chooseStudio')} →</Link></div>}
                    <div className="field">
                      <label htmlFor="answer-link">{t('answerLink')}</label>
                      <div className="linkrow">
                        <input id="answer-link" className="control" readOnly value={answer} onFocus={(e) => e.target.select()} />
                        <Button onClick={() => copy(answer)}>{t('copyLink')}</Button>
                        {'share' in navigator && <Button variant="ghost" onClick={() => void navigator.share({ title: plan.title, url: answer }).catch(() => {})}>{t('shareAction')}</Button>}
                      </div>
                    </div>
                    <div className="row"><Link className="btn ghost" href={`/p/${plan.token}`}>{t('answerAsMe')}</Link></div>
                    <PlanResults plan={plan} action={(s) => (
                      <Button variant={s.id === plan.chosen_slot ? 'primary' : 'ghost'} aria-pressed={s.id === plan.chosen_slot} onClick={() => call('plan_decide', { p_item: s.id, p_on: s.id !== plan.chosen_slot })}>
                        {t(s.id === plan.chosen_slot ? 'undo' : 'decide')}
                      </Button>
                    )} />
                    <Candidates plan={plan} action={(c) => (
                      <>
                        <Button aria-pressed={c.id === plan.chosen_candidate} onClick={() => call('plan_decide', { p_item: c.id, p_on: c.id !== plan.chosen_candidate })}>
                          {t(c.id === plan.chosen_candidate ? 'undo' : 'decideStudio')}
                        </Button>
                        <Button variant="ghost" onClick={() => call('plan_remove', { p_candidate: c.id })}>{t('remove')}</Button>
                      </>
                    )} />
                    <PlanSettings plan={plan} call={call} onDelete={async () => {
                      try { await must(backend().rpc('plan_delete', { p_manage: manage })); forgetPlanToken(); setDeleted(true) } catch (error) { fail(error) }
                    }} />
                    {plan.chosen_slot && <Claim manage={manage!} onDone={() => { forgetPlanToken(); setClaimed(true) }} />}
                  </>
                )
              }}
            </Loaded>
          )}
      </main>
    </>
  )
}
