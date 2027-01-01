'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Header } from '@/components/brand'
import { Catalog } from '@/components/catalog'
import { must, useLoad } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { Loaded } from '@/components/list'
import { Candidates, Decided, type PlanData } from '@/components/plan'
import { Claim } from '@/components/plan-claim'
import { useApp } from '@/components/providers'
import { Dates } from '@/components/session-board/dates'
import { Button } from '@/components/ui'
import { backend } from '@/lib/backend'
import { safeUrl } from '@/lib/domain/url'

const STORE = 'riffdays.plan'
const subscribe = (fn: () => void) => { window.addEventListener('hashchange', fn); return () => window.removeEventListener('hashchange', fn) }
// The management token stays in the fragment, which browsers never send to a server.
// A copy in this tab survives the trip through sign-in.
const readToken = () => window.location.hash.slice(1) || window.sessionStorage.getItem(STORE) || ''

/** The organizer's page of an account-free plan. */
export default function Plan() {
  const manage = useSyncExternalStore(subscribe, readToken, () => null)
  const { t, fail, toast } = useApp()
  const router = useRouter()
  const [claimed, setClaimed] = useState(false)
  const state = useLoad(async () => (manage
    ? must<PlanData & { token: string }>(backend().rpc('plan_get', { p_manage: manage }))
    : null), [manage])

  useEffect(() => { if (manage) window.sessionStorage.setItem(STORE, manage) }, [manage])

  async function run(action: () => Promise<unknown>) {
    try { await action(); state.reload() } catch (error) { fail(error); return false }
  }
  const call = (fn: string, args: Record<string, unknown>) => run(() => must(backend().rpc(fn, { p_manage: manage, ...args })))
  async function addTyped(v: Values) {
    const url = v.url ? safeUrl(String(v.url)) : ''
    if (url === null) { fail({ code: '23514' }); return false }
    return call('plan_add', { p_label: String(v.name), p_url: url })
  }
  async function copy(text: string) {
    await navigator.clipboard?.writeText(text).then(() => toast('copied'), () => {})
  }

  const dead = (state.error as { message?: string } | undefined)?.message === 'LINK_INVALID'
  return (
    <>
      <Header />
      <main>
        {claimed ? <><h1>{t('savedToBand')}</h1><Link className="btn primary" href="/app">{t('home')}</Link></>
          : manage === '' || dead ? <><h1>{t(dead ? 'linkDead' : 'noPlan')}</h1><Link href="/new">{t('makePoll')}</Link></>
          : state.error && !state.data ? <><p className="warn">{t('errGeneric')}</p><Button onClick={state.reload}>{t('retry')}</Button></>
          : (
            <Loaded state={state}>
              {(plan) => {
                if (!plan) return null
                const answer = `${window.location.origin}/p/${plan.token}`
                return (
                  <>
                    <p className="muted">{t('manageTitle')}</p>
                    <h1>{plan.title}</h1>
                    <p className="notice">{t('manageWarn')}</p>
                    <Decided plan={plan} />
                    <div className="share">
                      <label className="field wide"><span>{t('answerLink')}</span><input className="control" readOnly value={answer} onFocus={(e) => e.target.select()} /></label>
                      <Button onClick={() => copy(answer)}>{t('copyLink')}</Button>
                      {'share' in navigator && <Button variant="ghost" onClick={() => void navigator.share({ title: plan.title, url: answer }).catch(() => {})}>{t('shareAction')}</Button>}
                      <Link className="btn ghost" href={`/p/${plan.token}`}>{t('answerAsMe')}</Link>
                    </div>
                    <Dates data={{ slots: plan.slots, me: null }} timezone={Intl.DateTimeFormat().resolvedOptions().timeZone}
                      onAnswer={() => router.push(`/p/${plan.token}`)}
                      extra={(s) => (
                        <Button aria-pressed={s.id === plan.chosen_slot} onClick={() => call('plan_decide', { p_item: s.id, p_on: s.id !== plan.chosen_slot })}>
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
                    <details className="card">
                      <summary>{t('addOption')}</summary>
                      <h3>{t('fromCatalog')}</h3>
                      <Catalog action={(s) => <Button onClick={() => call('plan_add', { p_ref: s.id })}>{t('add')}</Button>} />
                      <h3>{t('orType')}</h3>
                      <RecordForm reset submit={t('add')} onSubmit={addTyped} fields={[
                        { name: 'name', label: t('studioName'), required: true, max: 160 },
                        { name: 'url', label: t('bookingUrl'), type: 'url', max: 500 },
                      ]} />
                    </details>
                    {plan.chosen_slot && <Claim manage={manage!} onDone={() => { window.sessionStorage.removeItem(STORE); setClaimed(true) }} />}
                  </>
                )
              }}
            </Loaded>
          )}
      </main>
    </>
  )
}
