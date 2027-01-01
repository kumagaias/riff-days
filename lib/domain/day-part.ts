/** Morning, afternoon and evening choices are ordinary six-hour slots that start at these local times. */
export const DAY_PARTS = [{ key: 'morningPart', time: '06:00' }, { key: 'dayPart', time: '12:00' }, { key: 'nightPart', time: '18:00' }] as const
export const PART_HOURS = 6
/** A day with no time chosen is stored from midnight and shown as the date alone. */
export const DATE_ONLY = '00:00'

/** Which rough part of the day a slot is, as the viewer's clock sees it. */
export function dayPart(startsAt: string, endsAt: string, timezone: string): (typeof DAY_PARTS)[number]['key'] | 'dateOnly' | null {
  if (new Date(endsAt).getTime() - new Date(startsAt).getTime() !== PART_HOURS * 3_600_000) return null
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(startsAt))
  if (clock === DATE_ONLY) return 'dateOnly'
  return DAY_PARTS.find((p) => p.time === clock)?.key ?? null
}
