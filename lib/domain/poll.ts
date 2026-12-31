export type Availability = 'yes' | 'maybe' | 'no'
export type Vote = { slot_id: string; availability: Availability }
export type Tally = { slotId: string; yes: number; maybe: number; no: number }

export function tally(slotIds: string[], votes: Vote[]): Tally[] {
  return slotIds.map((slotId) => {
    const own = votes.filter((v) => v.slot_id === slotId)
    const count = (a: Availability) => own.filter((v) => v.availability === a).length
    return { slotId, yes: count('yes'), maybe: count('maybe'), no: count('no') }
  })
}

/** Most yes, then fewest no, then most maybe. Null when nobody answered. */
export function bestSlot(tallies: Tally[]): string | null {
  const answered = tallies.filter((t) => t.yes + t.maybe + t.no > 0)
  answered.sort((a, b) => b.yes - a.yes || a.no - b.no || b.maybe - a.maybe)
  return answered[0]?.slotId ?? null
}
