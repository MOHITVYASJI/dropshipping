// A stable link for an image uploaded from the theme editor, or for a product photo by its id.
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'
import { MEDIA_NAME, serveStored } from '@/features/keystone/media/storage'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (MEDIA_NAME.test(id)) return serveStored(req, `theme/${id}`)
  if (!/^[a-z0-9]{20,40}$/i.test(id)) return new NextResponse(null, { status: 404 })
  const img = await keystoneContext.sudo().query.ProductImage.findOne({ where: { id }, query: 'image { url } imagePath' }).catch(() => null)
  const target: string | undefined = img?.image?.url || img?.imagePath
  if (!target) return new NextResponse(null, { status: 404 })
  // A relative Location: behind the host's proxy the request's own address is an internal one
  return new NextResponse(null, { status: 302, headers: { location: target, 'cache-control': 'public, max-age=3000' } })
}
