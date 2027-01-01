/** Times are "HH:MM" or "HH:MM:SS" on one festival day, so they compare as text. */
export type Act = { id: string; day: string; starts: string; ends: string }
export type Span = { starts: string; ends: string }

/** Wanted acts that play at the same time as another wanted act. Back to back is fine. */
export function clashing<T extends Act>(wanted: T[]): Set<string> {
  const hit = new Set<string>()
  for (const a of wanted) {
    for (const b of wanted) {
      if (a.id !== b.id && a.day === b.day && a.starts < b.ends && b.starts < a.ends) hit.add(a.id)
    }
  }
  return hit
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))

/**
 * When nobody is watching anything, between the first and the last listed act of a day.
 * `wanted` holds every act at least one member wants to see.
 */
export function freeTime(day: Span[], wanted: Span[], atLeast = 30): Span[] {
  if (!day.length) return []
  const first = day.map((a) => a.starts).sort()[0]!
  const last = day.map((a) => a.ends).sort().at(-1)!
  const gaps: Span[] = []
  let free = first
  for (const act of [...wanted].sort((a, b) => a.starts.localeCompare(b.starts))) {
    if (minutes(act.starts) - minutes(free) >= atLeast) gaps.push({ starts: free, ends: act.starts })
    if (act.ends > free) free = act.ends
  }
  if (minutes(last) - minutes(free) >= atLeast) gaps.push({ starts: free, ends: last })
  return gaps
}
