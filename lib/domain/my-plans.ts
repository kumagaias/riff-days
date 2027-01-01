const KEY = 'riffdays.plans'
const MAX = 20

/** The organizer tokens of plans made or opened in this browser, newest first. */
export function myPlans(store: Pick<Storage, 'getItem'>): string[] {
  try {
    const saved: unknown = JSON.parse(store.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : []
  } catch { return [] }
}

export function rememberPlan(store: Pick<Storage, 'getItem' | 'setItem'>, manage: string): void {
  store.setItem(KEY, JSON.stringify([manage, ...myPlans(store).filter((x) => x !== manage)].slice(0, MAX)))
}

export function dropPlan(store: Pick<Storage, 'getItem' | 'setItem'>, manage: string): void {
  store.setItem(KEY, JSON.stringify(myPlans(store).filter((x) => x !== manage)))
}
