import { reserveUpload } from '@/lib/server/recordings'
import { recordingDeps } from '@/lib/server/storage'

export const POST = (request: Request) => reserveUpload(request, recordingDeps())
