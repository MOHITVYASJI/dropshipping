// Every page the live theme owns lands here (proxy.ts rewrites to it): pick the template for the URL, render with the theme.
// If the theme cannot render (a broken Liquid edit, a data hiccup) the visitor gets the built-in store for a minute
// instead of an error page: the fk_react cookie tells proxy.ts to leave the theme out.
import { NextResponse } from 'next/server'
import { pageForPath } from '@/features/theme-engine/pages'

export const dynamic = 'force-dynamic'

const REGION = (process.env.NEXT_PUBLIC_DEFAULT_REGION ?? 'in').toLowerCase()

export async function GET(request: Request) {
  const original = new URL(request.headers.get('x-theme-url') ?? request.url)
  try {
    return await pageForPath(original, request.headers)
  } catch (error) {
    console.error('[theme] render failed, falling back to the built-in store', original.pathname, error)
    const path = /^\/(products|collections)\//.test(original.pathname) ? original.pathname : ''
    const res = NextResponse.redirect(new URL(`/${REGION}${path}`, original), 307)
    res.cookies.set('fk_react', '1', { maxAge: 60, path: '/', sameSite: 'lax' })
    return res
  }
}

export const HEAD = GET
