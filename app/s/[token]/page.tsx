'use client'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { Header } from '@/components/brand'
import { must, useLoad } from '@/components/data'
import { Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { SessionView } from '@/components/session-board/view'
import { Button } from '@/components/ui'
import { backend } from '@/lib/backend'
import { guestSecret, NAME_MAX, type BoardData, type SongVote } from '@/lib/domain/board'
import type { Availability } from '@/lib/domain/poll'

/** What a shared link opens: answer dates and songs without an account. */
export default function GuestBoard() {
  const { token } = useParams<{ token: string }>()
  const { t, fail, toast } = useApp()
  const [typed, setTyped] = useState<string>()
  const state = useLoad(() => must<BoardData>(backend().rpc('board', { p_token: token, p_secret: guestSecret(window.localStorage) })), [token])
  const name = typed ?? state.data?.me?.name ?? ''

  async function send(dates: Record<string, Availability>, songs: Record<string, Partial<SongVote>>) {
    if (!name.trim()) { toast('needName'); document.getElementById('guest-name')?.focus(); return }
    try {
      await must(backend().rpc('guest_answer', {
        p_token: token, p_secret: guestSecret(window.localStorage), p_name: name.trim(), p_dates: dates, p_songs: songs,
      }))
      toast('saved'); state.reload()
    } catch (error) { fail(error) }
  }

  return (
    <>
      <Header />
      <main>
        {(state.error as { message?: string } | undefined)?.message === 'LINK_INVALID'
          ? <><h1>{t('linkDead')}</h1><Link href="/">{t('home')}</Link></>
          : state.error && !state.data ? <><p className="warn">{t('errGeneric')}</p><Button onClick={state.reload}>{t('retry')}</Button></>
          : (
            <Loaded state={state}>
              {(data) => (
                <>
                  <h1>{data.band}</h1>
                  <label className="field">
                    <span>{t('yourName')}</span>
                    <input id="guest-name" className="control" maxLength={NAME_MAX} value={name} onChange={(e) => setTyped(e.target.value)} />
                  </label>
                  <SessionView data={data} timezone={Intl.DateTimeFormat().resolvedOptions().timeZone}
                    onAnswer={(slot, a) => send({ [slot]: a }, {})} onVote={(song, v) => send({}, { [song]: v })}
                    recordings={<p className="muted">{t('recordingsMembers')} <Link href="/auth">{t('signIn')}</Link></p>} />
                </>
              )}
            </Loaded>
          )}
      </main>
    </>
  )
}
