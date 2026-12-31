import { describe, expect, it, vi } from 'vitest'
import { errorKey } from '@/lib/i18n/dictionary'
import { handleAi, type AiDeps } from '@/lib/server/ai-handler'

const body = { feature: 'mc', language: 'en', bandId: '00000000-0000-0000-0000-000000000000', facts: 'first gig' }
const request = (payload: unknown, token = 'a.b.c') => new Request('http://x/api/ai', {
  method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(payload),
})
const deps = (over: Partial<AiDeps> = {}): AiDeps => ({
  enabled: true, modelId: 'm',
  reserve: vi.fn(async () => ({ draft_id: 'd', cached: null })),
  generate: vi.fn(async () => ' hello '),
  complete: vi.fn(async () => {}),
  ...over,
})

describe('AI route', () => {
  it('spends nothing unless authenticated, valid, enabled and within quota', async () => {
    const d = deps()
    expect((await handleAi(request(body, ''), d)).status).toBe(401)
    expect((await handleAi(request({}), d)).status).toBe(422)
    expect((await handleAi(request(body), deps({ ...d, enabled: false }))).status).toBe(503)
    const quota = deps({ ...d, reserve: async () => { throw { message: 'AI_QUOTA' } } })
    expect((await handleAi(request(body), quota)).status).toBe(429)
    expect((await handleAi(request(body), deps({ ...d, reserve: async () => { throw new Error('FORBIDDEN') } }))).status).toBe(403)
    expect(d.generate).not.toHaveBeenCalled()
  })
  it('reuses cached drafts, stores new ones and reports model failures', async () => {
    const cached = deps({ reserve: async () => ({ draft_id: 'd', cached: 'old' }) })
    expect(await (await handleAi(request(body), cached)).json()).toEqual({ text: 'old' })
    expect(cached.generate).not.toHaveBeenCalled()
    const fresh = deps()
    expect(await (await handleAi(request(body), fresh)).json()).toEqual({ text: 'hello' })
    expect(fresh.complete).toHaveBeenCalledWith('d', 'hello', 'a.b.c')
    expect((await handleAi(request(body), deps({ generate: async () => '  ' }))).status).toBe(503)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await handleAi(request(body), deps({ generate: async () => { throw new Error('boom') } }))).status).toBe(503)
  })
})

it('maps backend error codes to messages', () => {
  expect(errorKey({ message: 'INVITE_INVALID' })).toBe('errInvite')
  expect(errorKey({ code: '42501' })).toBe('errForbidden')
  expect(errorKey(undefined)).toBe('errGeneric')
})
