'use client'
import { createClient } from '@aws-amplifygen3/backend-client-js'

let client: ReturnType<typeof createClient> | undefined

/** Browser only. The publishable key is public; row level security protects data. */
export function backend() {
  client ??= createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, {
    auth: { sessionStore: 'cookie' },
  })
  return client
}
