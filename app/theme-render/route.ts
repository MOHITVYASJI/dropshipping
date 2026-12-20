// Every page the live theme owns lands here (proxy.ts rewrites to it): pick the template for the URL, render with the theme.
// If the theme cannot render (a broken Liquid edit, a data hiccup) the visitor gets the built-in store for a minute
// instead of an error page: the fk_react cookie tells proxy.ts to leave the theme out.
import { NextResponse } from 'next/server'
import { pageForPath } from '@/features/theme-engine/pages'
import { cachedPage, type Snapshot } from '@/features/theme-engine/page-cache'
import { THEME_PREVIEW_PARAM } from '@/features/theme-engine/sdk/theme-preview'

export const dynamic = 'force-dynamic'

const REGION = (process.env.NEXT_PUBLIC_DEFAULT_REGION ?? 'in').toLowerCase()

export async function GET(request: Request) {
  const original = new URL(request.headers.get('x-theme-url') ?? request.url)
  try {
    // Only anonymous visitors share copies: staff (cookie) see their own draft, and the editor's preview has a token.
    const shared = !request.headers.get('cookie')?.includes('keystonejs-session') && !original.searchParams.has(THEME_PREVIEW_PARAM)
    if (!shared) return await pageForPath(original, request.headers)
    const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? original.host
    const { page, from } = await cachedPage(`${host}${original.pathname}${original.search}`, async () => {
      const res = await pageForPath(original, request.headers)
      // errors and not-found pages are never kept
      return res.status === 200 ? { at: Date.now(), status: 200, type: res.headers.get('content-type') ?? 'text/html; charset=utf-8', body: await res.text() } : null
    })
    if (!page) return await pageForPath(original, request.headers)
    return new Response(request.method === 'HEAD' ? null : page.body, { status: page.status, headers: { 'content-type': page.type, 'referrer-policy': 'same-origin', 'x-page-cache': from } })
  } catch (error) {
    console.error('[theme] render failed, falling back to the built-in store', original.pathname, error)
    const path = /^\/(products|collections)\//.test(original.pathname) ? original.pathname : ''
    const res = NextResponse.redirect(new URL(`/${REGION}${path}`, original), 307)
    res.cookies.set('fk_react', '1', { maxAge: 60, path: '/', sameSite: 'lax' })
    return res
  }
}

export const HEAD = GET
