// Banner media (pictures, GIFs, videos) in the same S3 bucket as product photos.
import { randomBytes } from 'node:crypto'
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { s3ForcePathStyle } from '../lib/s3-storage'

export const MEDIA_NAME = /^[a-f0-9]{32}\.(webp|mp4|png|jpg|gif)$/

const client = () =>
  new S3Client({
    region: process.env.S3_REGION || 'us-east-1',
    endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: s3ForcePathStyle(process.env.S3_ENDPOINT),
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
  })

export async function saveMedia(data: Buffer, ext: string, type: string) {
  const name = `${randomBytes(16).toString('hex')}.${ext}`
  await client().send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET_NAME, Key: `theme/${name}`, Body: data, ContentType: type, CacheControl: 'public, max-age=31536000, immutable' }))
  return `/api/theme/media/${name}`
}

export const mediaUrl = (name: string) =>
  getSignedUrl(client(), new GetObjectCommand({ Bucket: process.env.S3_BUCKET_NAME, Key: `theme/${name}` }), { expiresIn: 5000 })
