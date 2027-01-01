import type { DataApi } from './data-api'

export const MAX_BYTES = 50 * 1024 * 1024

export type Storage = {
  uploadUrl: (key: string, type: string, size: number) => Promise<string>
  downloadUrl: (key: string) => Promise<string>
  size: (key: string) => Promise<number | null>
  remove: (key: string) => Promise<void>
}

export type RecordingDeps = { storage: Storage | null; db: (token: string) => DataApi }

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

/** The caller's JWT; row level security decides what it can reach. */
function bearer(request: Request): string | null {
  return /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? null
}

export async function reserveUpload(request: Request, deps: RecordingDeps): Promise<Response> {
  const token = bearer(request)
  if (!token) return json({ code: 'UNAUTHENTICATED' }, 401)
  if (!deps.storage) return json({ code: 'STORAGE_OFF' }, 503)
  const body = (await request.json().catch(() => null)) as { bandId?: unknown; title?: unknown; type?: unknown; size?: unknown } | null
  const { bandId, title, type, size } = body ?? {}
  if (typeof bandId !== 'string' || typeof title !== 'string' || !title.trim() || title.length > 120
    || typeof type !== 'string' || !Number.isInteger(size) || (size as number) <= 0) return json({ code: 'INVALID_INPUT' }, 422)
  const { data, error } = await deps.db(token).rpc('reserve_recording', { p_band: bandId, p_title: title.trim(), p_type: type, p_size: size })
  if (error) return json({ code: (error as { message?: string }).message ?? 'FORBIDDEN' }, 403)
  const row = (data as { id: string; object_key: string }[])[0]!
  return json({ id: row.id, uploadUrl: await deps.storage.uploadUrl(row.object_key, type, size as number) })
}

type Row = { id: string; object_key: string; size_bytes: number }

async function find(db: DataApi, id: string): Promise<Row | null> {
  const { data } = await db.from('recordings').select('id, object_key, size_bytes').eq('id', id).maybeSingle()
  return (data as Row | null) ?? null
}

export async function recordingAction(request: Request, id: string, deps: RecordingDeps): Promise<Response> {
  const token = bearer(request)
  if (!token) return json({ code: 'UNAUTHENTICATED' }, 401)
  if (!deps.storage) return json({ code: 'STORAGE_OFF' }, 503)
  const db = deps.db(token)
  if (request.method === 'DELETE') {
    // The row goes first: only the uploader or an admin can delete it.
    const { data } = await db.from('recordings').delete().eq('id', id).select('object_key')
    const gone = (data as { object_key: string | null }[] | null)?.[0]
    if (!gone) return json({ code: 'FORBIDDEN' }, 403)
    if (gone.object_key) await deps.storage.remove(gone.object_key)
    return json({})
  }
  const row = await find(db, id)
  // Linked takes have no stored object; the browser removes them itself.
  if (!row?.object_key) return json({ code: 'NOT_FOUND' }, 404)
  if (request.method === 'GET') return json({ url: await deps.storage.downloadUrl(row.object_key) })
  // POST: the browser says the upload finished; check the object really is what was reserved.
  if ((await deps.storage.size(row.object_key)) !== Number(row.size_bytes)) return json({ code: 'UPLOAD_MISSING' }, 409)
  const { data } = await db.from('recordings').update({ ready: true }).eq('id', id).select('id')
  return (data as unknown[] | null)?.length ? json({}) : json({ code: 'FORBIDDEN' }, 403)
}
