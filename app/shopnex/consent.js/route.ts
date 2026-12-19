import { readConsentScript } from '@/features/theme-engine/runtime/consent-script'

export function GET(request: Request) {
  try {
    return new Response(readConsentScript(), {
      headers: {
        'content-type': 'text/javascript; charset=utf-8',
        'cache-control': new URL(request.url).searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'no-cache',
      },
    })
  } catch {
    return new Response('Not found', { status: 404 })
  }
}
