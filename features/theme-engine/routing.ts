// Which URLs the theme renders, and whether it is live. Used by proxy.ts, before the storefront's country redirect.
import { NextResponse, type NextRequest } from 'next/server'
import { openfrontClient } from '@/features/storefront/lib/config'
import { THEME_PREVIEW_PARAM } from './sdk/theme-preview'

// Home, the catalog, a collection, a product, a content page, search. Cart, checkout, account and policies stay React pages.
const THEME_PATH = /^\/(?:(?:products|collections|pages)(?:\/[^/]+)?|search|play|wishlist|sell|categories)?$/
const COUNTRY_PREFIX = /^\/[a-z]{2}(?=\/|$)/

const LIVE_CACHE_MS = 10_000
let live: { at: number; value: boolean } | undefined

async function themeIsLive() {
  if (live && Date.now() - live.at < LIVE_CACHE_MS) return live.value
  let value = false
  try {
    const data = await openfrontClient.request(`{ onlineStores(take: 1) { enabled themeId } }`)
    const row = data.onlineStores?.[0]
    value = !!row?.enabled && !!row?.themeId
  } catch {
    // unreachable database: the React storefront answers, never a guess
  }
  live = { at: Date.now(), value }
  return value
}

/** A response for a URL the theme owns (rewrite or redirect), null for everything else */
export async function handleThemeRoutes(request: NextRequest) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  const { pathname, search } = request.nextUrl
  const preview = request.nextUrl.searchParams.has(THEME_PREVIEW_PARAM)
  const bare = pathname.replace(COUNTRY_PREFIX, '') || '/'
  // the old React catalogue looked unlike the rest of the shop: send it to the theme's pages
  if (bare === '/store' && !request.cookies.has('fk_react') && (await themeIsLive())) {
    const q = request.nextUrl.searchParams.get('q')
    return NextResponse.redirect(new URL(q ? `/search?q=${encodeURIComponent(q)}` : '/collections/all', request.url))
  }
  if (!THEME_PATH.test(bare)) return null
  if (!preview && request.cookies.has('fk_react')) return null // theme render failed a moment ago: built-in store (app/theme-render)
  if (!preview && !(await themeIsLive())) return null
  // /in/products/x is the same page as /products/x: one address for search engines
  if (bare !== pathname) return NextResponse.redirect(new URL(bare + search, request.url), 308)
  const headers = new Headers(request.headers)
  headers.set('x-theme-url', request.url)
  return NextResponse.rewrite(new URL('/theme-render', request.url), { request: { headers } })
}
