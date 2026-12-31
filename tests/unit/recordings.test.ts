import { describe, expect, it, vi } from 'vitest'
import { recordingAction, reserveUpload, type RecordingDeps } from '@/lib/server/recordings'

const request = (method: string, body?: unknown, token = 'a.b.c') =>
  new Request('http://x/api/recordings', { method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body ? JSON.stringify(body) : undefined })

function deps(row: unknown, rows: unknown[] = [], error: unknown = null) {
  const chain: Record<string, unknown> = {
    then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: rows, error }).then(resolve),
  }
  for (const op of ['select', 'eq', 'delete', 'update']) chain[op] = () => chain
  chain.maybeSingle = () => Promise.resolve({ data: row })
  const storage = {
    uploadUrl: vi.fn(async () => 'https://put'), downloadUrl: vi.fn(async () => 'https://get'),
    size: vi.fn(async () => 10), remove: vi.fn(async () => {}),
  }
  const value = { storage, db: () => ({ from: () => chain, rpc: async () => ({ data: rows, error }) }) } as unknown as RecordingDeps
  return { value, storage }
}
const upload = { bandId: 'b', title: 'take 1', type: 'audio/mpeg', size: 10 }

describe('recording routes', () => {
  it('signs nothing without a session, storage or valid input', async () => {
    const d = deps(null)
    expect((await reserveUpload(request('POST', upload, ''), d.value)).status).toBe(401)
    expect((await reserveUpload(request('POST', upload), { ...d.value, storage: null })).status).toBe(503)
    expect((await reserveUpload(request('POST', { ...upload, size: -1 }), d.value)).status).toBe(422)
    expect((await reserveUpload(request('POST', upload), deps(null, [], { message: 'FORBIDDEN' }).value)).status).toBe(403)
    expect(d.storage.uploadUrl).not.toHaveBeenCalled()
  })
  it('reserves, confirms, plays and deletes only what the database allows', async () => {
    const row = { id: 'r', object_key: 'b/r', size_bytes: 10 }
    const d = deps(row, [row])
    expect(await (await reserveUpload(request('POST', upload), d.value)).json()).toEqual({ id: 'r', uploadUrl: 'https://put' })
    expect((await recordingAction(request('POST'), 'r', d.value)).status).toBe(200)
    expect(await (await recordingAction(request('GET'), 'r', d.value)).json()).toEqual({ url: 'https://get' })
    expect((await recordingAction(request('DELETE'), 'r', d.value)).status).toBe(200)
    expect(d.storage.remove).toHaveBeenCalledWith('b/r')
  })
  it('refuses hidden recordings and uploads that did not arrive', async () => {
    const none = deps(null, [])
    expect((await recordingAction(request('GET'), 'r', none.value)).status).toBe(404)
    expect((await recordingAction(request('DELETE'), 'r', none.value)).status).toBe(403)
    expect(none.storage.remove).not.toHaveBeenCalled()
    const short = deps({ id: 'r', object_key: 'k', size_bytes: 99 })
    expect((await recordingAction(request('POST'), 'r', short.value)).status).toBe(409)
  })
})
