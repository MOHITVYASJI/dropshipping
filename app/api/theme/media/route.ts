// The theme editor's uploads (banners, header background): optimised, then stored. Staff only.
import type { IncomingMessage } from 'node:http'
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'
import { permissions } from '@/features/keystone/access'
import { MAX_UPLOAD_BYTES, isImage, optimizeImage, optimizeVideo } from '@/features/keystone/media/optimize'
import { saveMedia } from '@/features/keystone/media/storage'

export const dynamic = 'force-dynamic'
const bad = (message: string, status = 400) => NextResponse.json({ message }, { status })

export async function POST(req: Request) {
  const context = await keystoneContext.withRequest({ headers: { cookie: req.headers.get('cookie') || '' }, method: 'POST', url: '/api/theme/media' } as IncomingMessage)
  if (!context.session?.itemId || !(await permissions.canManageSalesChannels({ session: context.session }))) return bad('Not allowed', 403)
  const origin = req.headers.get('origin')
  if (origin && new URL(origin).host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))) return bad('Forbidden', 403)
  if (Number(req.headers.get('content-length')) > MAX_UPLOAD_BYTES + 100_000) return bad('File is too large (40 MB at most)', 413)
  const file = (await req.formData().catch(() => null))?.get('file')
  if (!(file instanceof File)) return bad('No file')
  if (file.size > MAX_UPLOAD_BYTES) return bad('File is too large (40 MB at most)', 413)
  const video = /^video\/(mp4|webm|quicktime)$/.test(file.type)
  if (!video && !isImage(file.type)) return bad('Use a JPG, PNG, WebP, GIF, MP4, WebM or MOV file')
  try {
    const input = Buffer.from(await file.arrayBuffer())
    const out = video ? await optimizeVideo(input) : await optimizeImage(input, file.type)
    const url = await saveMedia(out.data, out.ext, out.type)
    return NextResponse.json({ url, before: input.length, after: out.data.length })
  } catch (e) {
    console.error('media upload failed:', (e as Error).message)
    return bad('This file could not be processed')
  }
}
