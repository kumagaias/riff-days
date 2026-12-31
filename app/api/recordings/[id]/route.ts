import { recordingAction } from '@/lib/server/recordings'
import { recordingDeps } from '@/lib/server/storage'

type Context = { params: Promise<{ id: string }> }

const handle = async (request: Request, context: Context) => recordingAction(request, (await context.params).id, recordingDeps())

export const GET = handle
export const POST = handle
export const DELETE = handle
