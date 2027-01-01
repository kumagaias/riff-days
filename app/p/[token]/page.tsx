'use client'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { Header } from '@/components/brand'
import { must, useLoad } from '@/components/data'
import { Loaded } from '@/components/list'
import { Decided, Candidates, type PlanData } from '@/components/plan'
import { useApp } from '@/components/providers'
import { Dates } from '@/components/session-board/dates'
import { Button } from '@/components/ui'
import { backend } from '@/lib/backend'
import { guestSecret, NAME_MAX, type BoardData } from '@/lib/domain/board'
import type { Availability } from '@/lib/domain/poll'

type Poll = PlanData & { me: (NonNullable<BoardData['me']> & { picks: Record<string, boolean> }) | null }

/** The shared link of an account-free date poll. */
export default function QuickPoll() {
  const { token } = useParams<{ token: string }>()
  const { t, fail, toast } = useApp()
  const [typed, setTyped] = useState<string>()
  const state = useLoad(() => must<Poll>(backend().rpc('quick_get', { p_token: token, p_secret: guestSecret(window.localStorage) })), [token])
  const name = typed ?? state.data?.me?.name ?? ''

  async function send(dates: Record<string, Availability>, picks: Record<string, boolean>) {
    if (!name.trim()) { toast('needName'); document.getElementById('guest-name')?.focus(); return }
    try {
      await must(backend().rpc('quick_answer', { p_token: token, p_secret: guestSecret(window.localStorage), p_name: name.trim(), p_dates: dates, p_picks: picks }))
      toast('saved'); state.reload()
    } catch (error) { fail(error) }
  }
  async function copy() {
    await navigator.clipboard?.writeText(window.location.href).then(() => toast('copied'), () => {})
  }

  return (
    <>
      <Header />
      <main>
        {(state.error as { message?: string } | undefined)?.message === 'LINK_INVALID'
          ? <><h1>{t('linkDead')}</h1><Link href="/new">{t('makePoll')}</Link></>
          : state.error && !state.data ? <><p className="warn">{t('errGeneric')}</p><Button onClick={state.reload}>{t('retry')}</Button></>
          : (
            <Loaded state={state}>
              {(poll) => (
                <>
                  <h1>{poll.title}</h1>
                  <Decided plan={poll} />
                  <div className="share">
                    <Button onClick={copy}>{t('copyLink')}</Button>
                    <p className="muted">{t('pollNote')}</p>
                  </div>
                  <label className="field">
                    <span>{t('yourName')}</span>
                    <input id="guest-name" className="control" maxLength={NAME_MAX} value={name} onChange={(e) => setTyped(e.target.value)} />
                  </label>
                  <Dates data={poll} timezone={Intl.DateTimeFormat().resolvedOptions().timeZone} onAnswer={(slot, a) => void send({ [slot]: a }, {})} />
                  <Candidates plan={poll} action={(c) => (
                    <Button variant="ghost" aria-pressed={!!poll.me?.picks[c.id]} onClick={() => void send({}, { [c.id]: !poll.me?.picks[c.id] })}>{t('pickThis')}</Button>
                  )} />
                  <p className="muted">{t('bandPitch')} <Link href="/">{t('aboutBand')}</Link></p>
                </>
              )}
            </Loaded>
          )}
      </main>
    </>
  )
}
