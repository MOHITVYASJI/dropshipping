// Every uploaded picture or video is made smaller before it is stored.
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { Readable } from 'node:stream'
import sharp from 'sharp'

// The host has 512 MB: several photos decoded side by side got the server killed. One at a time, no cache.
sharp.concurrency(1)
sharp.cache(false)
let queue: Promise<unknown> = Promise.resolve()

export const MAX_UPLOAD_BYTES = 40 * 1024 * 1024
export type Optimized = { data: Buffer; ext: string; type: string }

const IMAGE = /^image\/(png|jpe?g|webp|gif|avif)$/
export const isImage = (type: string) => IMAGE.test(type)

/** WebP at quality 82 (no visible loss), at most 1920px; an animated GIF stays animated. Never returns a bigger file. */
export function optimizeImage(input: Buffer, type: string): Promise<Optimized> {
  const next = queue.then(() => shrink(input, type))
  queue = next.catch(() => {})
  return next
}

async function shrink(input: Buffer, type: string): Promise<Optimized> {
  const meta = await sharp(input, { animated: true }).metadata() // throws for anything that is not a picture
  let img = sharp(input, { animated: true })
  if ((meta.pages ?? 1) === 1) img = img.rotate() // phone photos carry their rotation in EXIF
  const data = await img.resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
  const ext = type === 'image/jpeg' ? 'jpg' : type.slice(6)
  return data.length < input.length ? { data, ext: 'webp', type: 'image/webp' } : { data: input, ext, type }
}

/** H.264 MP4, at most 720p-wide, 60 s, no sound (banners play muted) */
export async function optimizeVideo(input: Buffer): Promise<Optimized> {
  const ffmpeg = (await import('ffmpeg-static')).default as unknown as string
  const dir = await mkdtemp(join(tmpdir(), 'media-'))
  try {
    const src = join(dir, 'in')
    const out = join(dir, 'out.mp4')
    await writeFile(src, input)
    await promisify(execFile)(
      ffmpeg,
      // only real video containers: never let ffmpeg treat an upload as a playlist that reads other files or addresses
      ['-nostdin', '-protocol_whitelist', 'file', '-format_whitelist', 'mov,matroska,webm', '-i', src, '-t', '60',
        '-vf', 'scale=trunc(min(720\\,iw)/2)*2:-2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', '-threads', '1', out],
      { timeout: 10 * 60_000, maxBuffer: 20 * 1024 * 1024 },
    )
    return { data: await readFile(out), ext: 'mp4', type: 'video/mp4' }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

async function buffer(stream: NodeJS.ReadableStream) {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of stream) {
    size += (chunk as Buffer).length
    if (size > MAX_UPLOAD_BYTES) throw new Error('File is too large (40 MB at most)')
    chunks.push(chunk as Buffer)
  }
  return Buffer.concat(chunks)
}

/** Wraps the pictures of a parsed GraphQL multipart request (product photos and the like), wherever they sit in the variables */
export function optimizeUploads(value: any, seen = new Set<object>()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return
  seen.add(value)
  if (value.promise instanceof Promise) {
    value.promise = value.promise.then(async (file: any) => {
      if (!isImage(file.mimetype)) return file
      const input = await buffer(file.createReadStream())
      const out = await optimizeImage(input, file.mimetype).catch(() => ({ data: input, ext: '', type: file.mimetype }))
      const filename = out.ext ? String(file.filename).replace(/\.[^.]*$/, '') + '.' + out.ext : file.filename
      return { ...file, filename, mimetype: out.type, createReadStream: () => Readable.from([out.data]) }
    })
    return
  }
  Object.values(value).forEach((v) => optimizeUploads(v, seen))
}
