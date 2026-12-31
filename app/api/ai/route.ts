import { createAmazonBedrock } from '@ai-sdk/amazon-bedrock'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { generateText } from 'ai'
import { handleAi } from '@/lib/server/ai-handler'

export const maxDuration = 30

/** Runs as the signed-in user, so row level security and the quota function apply. */
function asUser(token: string) {
  return createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, { webTokenProvider: () => token })
}

export async function POST(request: Request): Promise<Response> {
  const modelId = process.env.BEDROCK_MODEL_ID ?? ''
  return handleAi(request, {
    modelId,
    enabled: Boolean(modelId) && process.env.AI_ENABLED !== 'false',
    async reserve(input, hash, token) {
      const { data, error } = await asUser(token).rpc('ai_reserve', { p_band: input.bandId, p_feature: input.feature, p_hash: hash })
      if (error) throw error
      return (data as { draft_id: string; cached: string | null }[])[0]!
    },
    async generate(prompt) {
      const bedrock = createAmazonBedrock({ region: process.env.BEDROCK_REGION, credentialProvider: fromNodeProviderChain() })
      // ARN or plain id: the SDK takes either.
      const { text } = await generateText({ model: bedrock(modelId), ...prompt, maxOutputTokens: 500, temperature: 0.3, maxRetries: 1, abortSignal: AbortSignal.timeout(20_000) })
      return text
    },
    async complete(draftId, text, token) {
      await asUser(token).rpc('ai_complete', { p_draft: draftId, p_result: text })
    },
  })
}
