import { createHash } from 'node:crypto'
import { buildPrompt, parseAiInput, type AiInput } from '@/lib/domain/ai'

export type AiDeps = {
  enabled: boolean
  modelId: string
  reserve: (input: AiInput, hash: string, token: string) => Promise<{ draft_id: string; cached: string | null }>
  generate: (prompt: { system: string; prompt: string }) => Promise<string>
  complete: (draftId: string, text: string, token: string) => Promise<void>
}

const reply = (status: number, body: Record<string, string>) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

/** Order matters: authenticate, validate, reserve quota, then spend money. */
export async function handleAi(request: Request, deps: AiDeps): Promise<Response> {
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!token) return reply(401, { code: 'UNAUTHENTICATED' })
  const input = parseAiInput(await request.json().catch(() => null))
  if (!input) return reply(422, { code: '23514' })
  if (!deps.enabled) return reply(503, { code: 'AI_DISABLED' })
  const hash = createHash('sha256').update(JSON.stringify([input, deps.modelId, 'v1'])).digest('hex')
  let slot: { draft_id: string; cached: string | null }
  try {
    slot = await deps.reserve(input, hash, token)
  } catch (error) {
    const message = String((error as { message?: string }).message ?? '')
    if (message.includes('AI_QUOTA')) return reply(429, { code: 'AI_QUOTA' })
    return reply(403, { code: 'FORBIDDEN' })
  }
  if (slot.cached) return reply(200, { text: slot.cached })
  try {
    const text = (await deps.generate(buildPrompt(input))).trim().slice(0, 4000)
    if (!text) return reply(503, { code: 'AI_FAILED' })
    await deps.complete(slot.draft_id, text, token)
    return reply(200, { text })
  } catch (error) {
    console.error('ai generation failed', (error as Error).name)
    return reply(503, { code: 'AI_FAILED' })
  }
}
