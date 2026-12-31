'use client'
import { must } from '@/components/data'
import { backend } from './backend'
import type { Band, BandEvent, Member, PersonalEvent, Poll, Role, Slot } from './types'

export type MyBand = Band & { role: Role }

export async function myBands(userId: string): Promise<MyBand[]> {
  const rows = await must<{ role: Role; bands: Band }[]>(
    backend().from('band_members').select('role, bands(*)').eq('user_id', userId).order('joined_at'))
  return rows.map((r) => ({ ...r.bands, role: r.role }))
}

export function members(bandId: string): Promise<Member[]> {
  return must(backend().from('band_members').select('*, profiles(display_name)').eq('band_id', bandId).order('joined_at'))
}

/** Row level security limits this to the caller's bands and own plans. */
export async function agenda(fromIso: string) {
  const db = backend()
  const [events, personal] = await Promise.all([
    must<(BandEvent & { bands: { name: string } | null })[]>(
      db.from('events').select('*, bands(name)').gte('ends_at', fromIso).neq('status', 'CANCELLED').order('starts_at').limit(50)),
    must<PersonalEvent[]>(db.from('personal_events').select('*').gte('ends_at', fromIso).order('starts_at').limit(50)),
  ])
  return { events, personal }
}

export function openPolls(): Promise<(Poll & { poll_slots: (Slot & { poll_votes: { user_id: string }[] })[] })[]> {
  return must(backend().from('polls').select('*, poll_slots(*, poll_votes(user_id))').eq('status', 'OPEN').order('created_at').limit(20))
}

export const eventHref = (e: { id: string; type: string }) => `/app/${e.type === 'LIVE' ? 'lives' : 'rehearsals'}/${e.id}`
