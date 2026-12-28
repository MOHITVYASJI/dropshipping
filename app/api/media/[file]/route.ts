// A stable, cacheable address for product photos (the storage's own addresses expire).
import { serveStored } from '@/features/keystone/media/storage'

export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  // Root level pictures only: no folders
  if (!/^[\w-]+\.(webp|jpe?g|png|gif)$/i.test(file)) return new Response(null, { status: 404 })
  return serveStored(req, file)
}
