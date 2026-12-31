import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import type { RecordingDeps, Storage } from './recordings'

/** Set by the Amplify S3 integration; null until a bucket is connected. */
function storage(): Storage | null {
  const Bucket = process.env.BUCKET_NAME
  if (!Bucket) return null
  // No automatic checksum: a browser PUT to a presigned URL cannot supply it.
  const s3 = new S3Client({ region: process.env.BUCKET_REGION, requestChecksumCalculation: 'WHEN_REQUIRED' })
  return {
    uploadUrl: (Key, ContentType, ContentLength) =>
      getSignedUrl(s3, new PutObjectCommand({ Bucket, Key, ContentType, ContentLength }), { expiresIn: 600, signableHeaders: new Set(['content-type', 'content-length']) }),
    downloadUrl: (Key) => getSignedUrl(s3, new GetObjectCommand({ Bucket, Key }), { expiresIn: 3600 }),
    size: async (Key) => {
      try { return (await s3.send(new HeadObjectCommand({ Bucket, Key }))).ContentLength ?? null } catch { return null }
    },
    remove: async (Key) => { await s3.send(new DeleteObjectCommand({ Bucket, Key })) },
  }
}

export function recordingDeps(): RecordingDeps {
  return {
    storage: storage(),
    db: (token) => createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, { webTokenProvider: () => token }),
  }
}
