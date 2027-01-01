export type SavedSet = {
  userId: string
  eventId: string
  title: string
  savedAt: number
  items: { title: string; kind: string; lyrics: string; notes: string }[]
}
const PREFIX = 'riffdays.set.'
export const TTL_MS = 7 * 24 * 60 * 60 * 1000

export function saveSet(store: Storage, set: Omit<SavedSet, 'savedAt'> & { savedAt?: number }): void {
  store.setItem(PREFIX + set.eventId, JSON.stringify({ savedAt: Date.now(), ...set }))
}

/** Returns a saved set only to the account that saved it, within 7 days. */
export function loadSet(store: Storage, eventId: string, userId: string, now = Date.now()): SavedSet | null {
  const raw = store.getItem(PREFIX + eventId)
  if (!raw) return null
  const set = JSON.parse(raw) as SavedSet
  if (set.userId !== userId || now - set.savedAt > TTL_MS) {
    store.removeItem(PREFIX + eventId)
    return null
  }
  return set
}

export function clearSets(store: Storage): void {
  const keys = Array.from({ length: store.length }, (_, i) => store.key(i)!)
  for (const key of keys) if (key.startsWith(PREFIX) || key === 'riffdays.user' || key === 'riffdays.plans') store.removeItem(key)
}
