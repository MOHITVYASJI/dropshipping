// The app icon for the manifest, home screen and notifications: the dashboard's upload, else the built-in one.
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'
import { serveStored } from '@/features/keystone/media/storage'
import { ICON_SIZES, renderIcon, uploadedIconName } from '@/features/theme-engine/app-icon'

export const dynamic = 'force-dynamic'

export async function GET(req: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = Number((await params).size)
  if (!ICON_SIZES.includes(size)) return new NextResponse(null, { status: 404 })
  try {
    const [store]: any[] = await keystoneContext.sudo().db.OnlineStore.findMany({ take: 1 })
    const name = uploadedIconName(store?.document?.settings?.app_icon)
    if (name) {
      const res = await serveStored(req, `theme/${name}`)
      if (res.ok) {
        const png = await renderIcon(Buffer.from(await res.arrayBuffer()), size)
        return new NextResponse(new Uint8Array(png), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=3600' } })
      }
    }
  } catch (e) {
    console.error('app icon failed:', (e as Error).message)
  }
  // relative, so it stays on the address the visitor used (behind the host's proxy req.url is internal)
  return new NextResponse(null, { status: 302, headers: { location: `/images/brand/icon-${size}.png`, 'cache-control': 'public, max-age=300' } })
}
