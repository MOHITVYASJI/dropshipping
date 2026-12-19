// Every page the live theme owns lands here (proxy.ts rewrites to it): pick the template for the URL, render with the theme.
import { pageForPath } from '@/features/theme-engine/pages'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const original = new URL(request.headers.get('x-theme-url') ?? request.url)
  return pageForPath(original, request.headers)
}

export const HEAD = GET
