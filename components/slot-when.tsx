'use client'
import { dayPart } from '@/lib/domain/day-part'
import { formatDateTime } from '@/lib/domain/time'
import type { Locale } from '@/lib/i18n/dictionary'
import { useApp } from './providers'

type Slot = { starts_at: string; ends_at: string }
export const viewerZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/** "Wed, Jan 13 · Evening", or the date with its start time. */
export function slotName(slot: Slot, locale: Locale, part: string | null): string {
  if (!part) return formatDateTime(slot.starts_at, locale, viewerZone())
  return `${new Intl.DateTimeFormat(locale, { timeZone: viewerZone(), month: 'short', day: 'numeric', weekday: 'short' }).format(new Date(slot.starts_at))} ${part}`.trim()
}

export function useSlotName() {
  const { t, locale } = useApp()
  return (slot: Slot) => {
    const part = dayPart(slot.starts_at, slot.ends_at, viewerZone())
    return slotName(slot, locale, part && (part === 'dateOnly' ? ' ' : t(part)))
  }
}

export function SlotWhen({ slot }: { slot: Slot }) {
  const { locale } = useApp()
  const name = useSlotName()
  const clock = new Intl.DateTimeFormat(locale, { timeZone: viewerZone(), hour: '2-digit', minute: '2-digit' })
  const part = dayPart(slot.starts_at, slot.ends_at, viewerZone())
  return (
    <>
      <strong>{name(slot)}</strong>
      {part !== 'dateOnly' && <span className="muted">{part && clock.format(new Date(slot.starts_at))}〜{clock.format(new Date(slot.ends_at)).replace(/^0?0:00$/, '24:00')}</span>}
    </>
  )
}
