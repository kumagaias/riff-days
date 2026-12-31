import type { createClient } from '@aws-amplifygen3/backend-client-js'

/** The part of the Data API client the recording handlers use. */
export type DataApi = Pick<ReturnType<typeof createClient>, 'from' | 'rpc'>
