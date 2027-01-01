export type Range = { starts_at: string; ends_at: string }

/** Half-open overlap: adjacent ranges do not conflict. */
export function overlaps(a: Range, b: Range): boolean {
  return Date.parse(a.starts_at) < Date.parse(b.ends_at) && Date.parse(b.starts_at) < Date.parse(a.ends_at)
}

function offsetMs(at: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(at)
  const v = Object.fromEntries(parts.map((p) => [p.type, Number(p.value)]))
  return Date.UTC(v.year!, v.month! - 1, v.day, v.hour, v.minute, v.second) - Math.floor(at / 1000) * 1000
}

/** "2027-01-10T19:00" read as wall-clock time in `timeZone`, returned as UTC ISO. */
export function zonedToUtc(local: string, timeZone: string): string {
  const wall = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local) ? Date.parse(`${local}:00Z`) : NaN
  if (Number.isNaN(wall)) throw new Error('INVALID_DATE')
  let utc = wall - offsetMs(wall, timeZone)
  utc = wall - offsetMs(utc, timeZone)
  return new Date(utc).toISOString()
}

export function utcToZoned(iso: string, timeZone: string): string {
  const at = Date.parse(iso)
  return new Date(at + offsetMs(at, timeZone)).toISOString().slice(0, 16)
}

export function formatDateTime(iso: string, locale: string, timeZone: string): string {
  // Midnight is how a date without a time is stored, so only the date is shown.
  const midnight = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)) === '00:00'
  return new Intl.DateTimeFormat(locale, {
    timeZone, month: 'short', day: 'numeric', weekday: 'short', ...(midnight ? {} : { hour: '2-digit', minute: '2-digit' }),
  }).format(new Date(iso))
}
