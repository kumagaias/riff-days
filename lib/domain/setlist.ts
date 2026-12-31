export type SetItem = { kind: string; duration_seconds: number }

/** Total counted seconds; changeovers and SE can be left out of the slot. */
export function totalSeconds(items: SetItem[], countChangeover: boolean): number {
  return items
    .filter((i) => countChangeover || (i.kind !== 'CHANGEOVER' && i.kind !== 'SE'))
    .reduce((sum, i) => sum + i.duration_seconds, 0)
}

export function mmss(seconds: number): string {
  const sign = seconds < 0 ? '-' : ''
  const s = Math.abs(Math.round(seconds))
  return `${sign}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function move<T>(list: T[], index: number, delta: number): T[] {
  const to = index + delta
  if (to < 0 || to >= list.length || index < 0 || index >= list.length) return list
  const next = [...list]
  ;[next[index], next[to]] = [next[to]!, next[index]!]
  return next
}
