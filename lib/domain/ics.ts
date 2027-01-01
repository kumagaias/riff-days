export type Entry =
  | { id: string; label: string; starts_at: string; ends_at: string }
  | { id: string; label: string; start_date: string; end_date: string | null }

/** The calendar date of an instant where the reader lives, as YYYY-MM-DD. */
export function dayOf(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))
}

/** Whether a timed plan falls on any day of an all-day one. The end instant itself does not count. */
export function onDays(plan: { starts_at: string; ends_at: string }, day: { start_date: string; end_date: string | null }, timeZone: string): boolean {
  const last = dayOf(new Date(new Date(plan.ends_at).getTime() - 1).toISOString(), timeZone)
  return dayOf(plan.starts_at, timeZone) <= (day.end_date ?? day.start_date) && last >= day.start_date
}

const stamp = (iso: string) => iso.replace(/[-:]|\.\d+/g, '').replace('+0000', 'Z')
const text = (value: string) => value.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
const dayAfter = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

/** An iCalendar file of the reader's own plans, for their phone calendar. */
export function toIcs(entries: Entry[], now = new Date()): string {
  const events = entries.flatMap((e) => [
    'BEGIN:VEVENT', `UID:${e.id}@riffdays`, `DTSTAMP:${stamp(now.toISOString())}`,
    ...('starts_at' in e
      ? [`DTSTART:${stamp(new Date(e.starts_at).toISOString())}`, `DTEND:${stamp(new Date(e.ends_at).toISOString())}`]
      : [`DTSTART;VALUE=DATE:${e.start_date.replaceAll('-', '')}`, `DTEND;VALUE=DATE:${dayAfter(e.end_date ?? e.start_date).replaceAll('-', '')}`]),
    `SUMMARY:${text(e.label)}`, 'END:VEVENT',
  ])
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//riffdays//EN', ...events, 'END:VCALENDAR', ''].join('\r\n')
}
