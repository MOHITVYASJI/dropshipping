// A stable link for an image uploaded from the theme editor. The storage hands out web addresses that expire, so
// settings store /api/theme/media/<id> and this sends the visitor to a fresh one.
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'
import { MEDIA_NAME, mediaUrl } from '@/features/keystone/media/storage'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (MEDIA_NAME.test(id)) {
    const res = NextResponse.redirect(await mediaUrl(id), 302)
    res.headers.set('cache-control', 'public, max-age=3000')
    return res
  }
  if (!/^[a-z0-9]{20,40}$/i.test(id)) return new NextResponse(null, { status: 404 })
  const img = await keystoneContext.sudo().query.ProductImage.findOne({ where: { id }, query: 'image { url } imagePath' }).catch(() => null)
  const target: string | undefined = img?.image?.url || img?.imagePath
  if (!target) return new NextResponse(null, { status: 404 })
  const res = NextResponse.redirect(new URL(target, req.url), 302)
  res.headers.set('cache-control', 'public, max-age=3000') // the storage address lives 5000 s
  return res
}
