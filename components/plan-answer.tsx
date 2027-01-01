'use client'
import { useState, type FormEvent } from 'react'
import { NAME_MAX } from '@/lib/domain/board'
import type { Availability } from '@/lib/domain/poll'
import { Candidates, type PlanData } from './plan'
import { useApp } from './providers'
import { SlotWhen, useSlotName } from './slot-when'
import { Button } from './ui'

const MARK = { yes: '○', maybe: '△', no: '×' } as const
const LABEL = { yes: 'canCome', maybe: 'maybeCome', no: 'cannotCome' } as const

export type Mine = { name: string; comment: string; dates: Record<string, Availability>; notes?: Record<string, string>; picks: Record<string, boolean> }
export type Reply = { name: string; dates: Record<string, Availability>; notes: Record<string, string>; picks: Record<string, boolean>; comment: string }

/** Everything is chosen first and sent once; the same browser can send it again to change it. */
export function PlanAnswer({ plan, me, onSend }: { plan: PlanData; me: Mine | null; onSend: (reply: Reply) => Promise<void> }) {
  const { t, toast } = useApp()
  const slotName = useSlotName()
  const [reply, setReply] = useState<Reply>(() => ({ name: me?.name ?? '', dates: me?.dates ?? {}, notes: me?.notes ?? {}, picks: me?.picks ?? {}, comment: me?.comment ?? '' }))
  const [busy, setBusy] = useState(false)
  const set = (change: Partial<Reply>) => setReply((r) => ({ ...r, ...change }))

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!reply.name.trim()) { toast('needName'); document.getElementById('guest-name')?.focus(); return }
    if (Object.entries(reply.notes).some(([id, note]) => note.trim() && !reply.dates[id])) { toast('markNeeded'); return }
    setBusy(true)
    await onSend({ ...reply, name: reply.name.trim() })
    setBusy(false)
  }

  return (
    <form className="answer-form" onSubmit={submit}>
      {me && <p className="notice">{t('savedHere')}</p>}
      <label className="field">
        <span>{t('yourName')}</span>
        <input id="guest-name" className="control" maxLength={NAME_MAX} value={reply.name} onChange={(e) => set({ name: e.target.value })} />
      </label>
      <ul className="dates">
        {plan.slots.map((s) => (
          <li key={s.id}>
            <div className="when"><SlotWhen slot={s} /></div>
            <div className="reply">
              <div className="answer" role="group" aria-label={`${slotName(s)} ${t('yourAnswer')}`}>
                {(['yes', 'maybe', 'no'] as const).map((a) => (
                  <Button key={a} variant="ghost" aria-label={t(LABEL[a])} aria-pressed={reply.dates[s.id] === a}
                    onClick={() => set({ dates: { ...reply.dates, [s.id]: a } })}>{MARK[a]}</Button>
                ))}
              </div>
              <input className="control" maxLength={60} aria-label={`${slotName(s)} ${t('dayNote')}`} placeholder={t('dayNote')}
                value={reply.notes[s.id] ?? ''} onChange={(e) => set({ notes: { ...reply.notes, [s.id]: e.target.value } })} />
            </div>
          </li>
        ))}
      </ul>
      <Candidates plan={plan} action={(c) => (
        <Button variant="ghost" aria-pressed={!!reply.picks[c.id]} onClick={() => set({ picks: { ...reply.picks, [c.id]: !reply.picks[c.id] } })}>{t('pickThis')}</Button>
      )} />
      <label className="field">
        <span>{t('comment')}</span>
        <input className="control" maxLength={140} value={reply.comment} onChange={(e) => set({ comment: e.target.value })} />
      </label>
      <div className="row"><Button type="submit" disabled={busy}>{t(me ? 'updateAnswer' : 'sendAnswer')}</Button></div>
    </form>
  )
}
