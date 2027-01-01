// A tiny stand-in for the Data API: fixtures per table, every query chain resolves.
export const calls: { name: string; args: unknown[] }[] = []
export const state: { user: { id: string; name: string } | null; tables: Record<string, unknown[]>; rpc: Record<string, unknown>; error: unknown } = {
  user: { id: 'u1', name: 'Aki' }, tables: {}, rpc: {}, error: null,
}

function query(table: string) {
  let single = false
  let write: unknown
  const filters: [string, unknown][] = []
  const chain: Record<string, unknown> = {
    then(resolve: (v: unknown) => unknown) {
      const rows = (state.tables[table] ?? []) as Record<string, unknown>[]
      const found = rows.filter((r) => filters.every(([k, v]) => !(k in r) || r[k] === v))
      const data = write ? (single ? { id: 'new', type: 'LIVE', ...(write as object) } : []) : single ? (found[0] ?? null) : found
      return Promise.resolve({ data: state.error ? null : data, error: state.error }).then(resolve)
    },
  }
  for (const op of ['select', 'order', 'limit', 'gte', 'lte', 'or', 'range', 'neq', 'is', 'delete']) {
    chain[op] = (...args: unknown[]) => { if (op === 'delete') calls.push({ name: `${table}.delete`, args }); return chain }
  }
  for (const op of ['insert', 'update', 'upsert']) {
    chain[op] = (row: unknown) => { write = row; calls.push({ name: `${table}.${op}`, args: [row] }); return chain }
  }
  chain.eq = (k: string, v: unknown) => { filters.push([k, v]); return chain }
  chain.single = () => { single = true; return chain }
  chain.maybeSingle = chain.single
  return chain
}

const ok = (data: unknown = {}) => Promise.resolve({ data: state.error ? null : data, error: state.error })
const auth = new Proxy({
  getSession: () => ok({ session: state.user ? { user: state.user, access_token: 'a.b.c' } : null }),
} as Record<string, unknown>, {
  get(target, key: string) {
    if (key in target) return target[key]
    const call = (...args: unknown[]) => { calls.push({ name: `auth.${key}`, args }); return ok() }
    return key === 'signIn' || key === 'signUp' ? { email: call } : call
  },
})

export const fake = {
  auth,
  from: (table: string) => query(table),
  rpc: (name: string, args: unknown) => { calls.push({ name: `rpc.${name}`, args: [args] }); return ok(state.rpc[name] ?? 'new-id') },
}
