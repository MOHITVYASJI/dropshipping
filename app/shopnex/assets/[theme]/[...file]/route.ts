// A theme's own files (CSS, JS, images): themes/{theme}/assets/{file}
import { readFile } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { THEMES_DIR } from '@/features/theme-engine/runtime/theme'

const TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
}

export async function GET(request: Request, { params }: { params: Promise<{ theme: string; file: string[] }> }) {
  const { theme, file } = await params
  const root = resolve(join(THEMES_DIR, theme, 'assets'))
  const path = resolve(join(root, ...file))
  const type = TYPES[extname(path).toLowerCase()]
  if (!type || !path.startsWith(root + sep)) return new Response('Not found', { status: 404 })
  try {
    const body = await readFile(path)
    const versioned = new URL(request.url).searchParams.has('v')
    return new Response(body, {
      headers: { 'content-type': type, 'cache-control': versioned ? 'public, max-age=31536000, immutable' : 'public, max-age=300' },
    })
  } catch {
    return new Response('Not found', { status: 404 })
  }
}
