'use client'
import type { ReactNode } from 'react'
import type { BoardSlot } from '@/lib/domain/board'
import { formatDateTime } from '@/lib/domain/time'
import { safeUrl } from '@/lib/domain/url'
import { useApp } from './providers'

export type Candidate = { id: string; kind: 'studio' | 'event'; label: string; url: string; votes: number }
export type PlanData = { title: string; slots: BoardSlot[]; candidates: Candidate[]; chosen_slot: string | null; chosen_candidate: string | null; deadline: string | null; comments: { name: string; comment: string }[] }

export function ExternalLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const url = safeUrl(href)
  return url ? <a className={className} href={url} target="_blank" rel="noopener noreferrer">{children}</a> : null
}

/** What the organizer settled on, with the official page to book. */
export function Decided({ plan }: { plan: PlanData }) {
  const { t, locale } = useApp()
  const slot = plan.slots.find((s) => s.id === plan.chosen_slot)
  if (!slot) return null
  const studio = plan.candidates.find((c) => c.id === plan.chosen_candidate)
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return (
    <div className="next" role="status">
      <span>{t('decidedTitle')}</span>
      <strong>{formatDateTime(slot.starts_at, locale, zone)}</strong>
      {studio && <span>{studio.label}</span>}
      {studio?.url && (studio.kind === 'event'
        ? <ExternalLink className="btn primary" href={studio.url}>{t('officialPage')}</ExternalLink>
        : <><ExternalLink className="btn primary" href={studio.url}>{t('bookingPage')}</ExternalLink><small>{t('checkAvailability')}</small></>)}
    </div>
  )
}

export function Candidates({ plan, action }: { plan: PlanData; action: (c: Candidate) => ReactNode }) {
  const { t } = useApp()
  return (['studio', 'event'] as const).map((kind) => {
    const list = plan.candidates.filter((c) => c.kind === kind)
    if (!list.length) return null
    return (
      <section key={kind} className="card">
        <h2>{t(kind === 'studio' ? 'studioVote' : 'eventVote')}</h2>
        <ul className="list">
          {list.map((c) => (
            <li key={c.id}>
              <span>
                <strong>{c.label}</strong>{c.id === plan.chosen_candidate && <em className="chosen">{t('chosen')}</em>}<br />
                <span className="muted">{c.votes}{t('votes')} {c.url && <ExternalLink href={c.url}>{t(kind === 'studio' ? 'bookingPage' : 'officialPage')}</ExternalLink>}</span>
              </span>
              <span className="row">{action(c)}</span>
            </li>
          ))}
        </ul>
      </section>
    )
  })
}
