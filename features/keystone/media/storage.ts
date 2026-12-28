// Banner media (pictures, GIFs, videos) in the same S3 bucket as product photos.
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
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

const TYPES: Record<string, string> = { webp: 'image/webp', mp4: 'video/mp4', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif' }

// Files never change under the same name, so one download from the (far away) bucket is enough:
// it's kept on this server's disk, and browsers keep it for a year.
export async function serveStored(req: Request, key: string) {
  const file = join(tmpdir(), 'bz-media', key.replace(/\//g, '_'))
  let data = await readFile(file).catch(() => null)
  if (!data) {
    try {
      const object = await client().send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET_NAME, Key: key }))
      data = Buffer.from(await object.Body!.transformToByteArray())
    } catch {
      return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } })
    }
    // Written aside and renamed, so a half written file is never served
    const part = `${file}.${randomBytes(4).toString('hex')}`
    await mkdir(dirname(file), { recursive: true }).then(() => writeFile(part, data!)).then(() => rename(part, file)).catch(() => {})
  }
  const headers: Record<string, string> = {
    'content-type': TYPES[key.slice(key.lastIndexOf('.') + 1).toLowerCase()] || 'application/octet-stream',
    'cache-control': 'public, max-age=31536000, immutable',
    'accept-ranges': 'bytes',
  }
  // Video players ask for pieces (iPhones won't play without this)
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '')
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, data.length - Number(range[2]))
    const end = range[1] && range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1
    if (start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${data.length}` } })
    return new Response(new Uint8Array(data.subarray(start, end + 1)), { status: 206, headers: { ...headers, 'content-range': `bytes ${start}-${end}/${data.length}` } })
  }
  return new Response(new Uint8Array(data), { headers })
}
