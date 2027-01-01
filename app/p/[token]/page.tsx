'use client'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Header } from '@/components/brand'
import { must, useLoad } from '@/components/data'
import { Loaded } from '@/components/list'
import { Decided, type PlanData } from '@/components/plan'
import { PlanAnswer, type Mine, type Reply } from '@/components/plan-answer'
import { PlanResults } from '@/components/plan-results'
import { useApp } from '@/components/providers'
import { Button } from '@/components/ui'
import { formatDateTime } from '@/lib/domain/time'
import { backend } from '@/lib/backend'
import { guestSecret } from '@/lib/domain/board'

type Poll = PlanData & { me: Mine | null }

/** The shared link of an account-free date poll. */
export default function QuickPoll() {
  const { token } = useParams<{ token: string }>()
  const { t, locale, fail, toast } = useApp()
  const state = useLoad(() => must<Poll>(backend().rpc('quick_get', { p_token: token, p_secret: guestSecret(window.localStorage) })), [token])

  async function send(r: Reply) {
    try {
      await must(backend().rpc('quick_answer', { p_token: token, p_secret: guestSecret(window.localStorage), p_name: r.name, p_dates: r.dates, p_picks: r.picks, p_comment: r.comment, p_notes: r.notes }))
      toast('saved'); state.reload()
    } catch (error) { fail(error) }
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
                  {poll.deadline && (
                    <p className="notice">{t('deadline')}: {formatDateTime(poll.deadline, locale, Intl.DateTimeFormat().resolvedOptions().timeZone)}
                      {new Date(poll.deadline) <= new Date() && <><br />{t('closed')}</>}</p>
                  )}
                  <p className="muted">{t('pollNote')}</p>
                  <PlanAnswer key={poll.me ? 'mine' : 'new'} plan={poll} me={poll.me} onSend={send} />
                  <PlanResults plan={poll} />
                  <p className="muted">{t('bandPitch')} <Link href="/">{t('aboutBand')}</Link></p>
                </>
              )}
            </Loaded>
          )}
      </main>
    </>
  )
}
