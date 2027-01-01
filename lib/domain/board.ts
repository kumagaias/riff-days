import type { Availability } from './poll'

export type Part = 'ok' | 'practice' | 'no'
export type SongVote = { want: boolean; part: Part | null }
export type BoardSlot = {
  id: string; poll_id: string; poll: string; starts_at: string; ends_at: string; place: string
  answers: { name: string; a: Availability; guest: boolean; note?: string }[]
}
export type BoardSong = { id: string; title: string; artist: string; url: string; chosen: boolean; want: number; ok: number; practice: number; no: number }
export type BoardData = {
  band: string
  next: { id: string; title: string; starts_at: string; ends_at: string; venue: string; venue_url: string | null; reservation: string } | null
  slots: BoardSlot[]
  songs: BoardSong[]
  me: { name: string; dates: Record<string, Availability>; songs: Record<string, SongVote> } | null
}

export const NAME_MAX = 30

/** Chosen songs first, then the ones most people want and can play. */
export function rankSongs(songs: BoardSong[]): BoardSong[] {
  const score = (s: BoardSong) => s.want * 3 + s.ok * 2 + s.practice - s.no * 3
  return [...songs].sort((a, b) => Number(b.chosen) - Number(a.chosen) || score(b) - score(a))
}

/** The date most people can make; a "no" outweighs a "maybe". */
export function bestDate(slots: BoardSlot[]): string | null {
  const score = (s: BoardSlot) => s.answers.reduce((n, a) => n + (a.a === 'yes' ? 2 : a.a === 'maybe' ? 1 : -2), 0)
  const answered = slots.filter((s) => s.answers.length)
  return answered.length ? answered.reduce((best, s) => (score(s) > score(best) ? s : best)).id : null
}

/** "1:23" for a position in a recording. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** A 64-character secret that identifies a guest's browser. */
export function guestSecret(storage: Pick<Storage, 'getItem' | 'setItem'>): string {
  const saved = storage.getItem('riffdays.guest')
  if (saved) return saved
  const fresh = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll('-', '')
  storage.setItem('riffdays.guest', fresh)
  return fresh
}

/** "1:23" (or plain seconds) typed by hand, for takes played outside this app. */
export function parseClock(text: string): number | null {
  const m = /^(?:(\d{1,3}):([0-5]\d)|(\d{1,5}))$/.exec(text.trim())
  if (!m) return null
  const seconds = m[3] !== undefined ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2])
  return seconds <= 36_000 ? seconds : null
}
