import { loadCatalog } from './runtime/catalog'
import { loadTheme, render, type ThemePage } from './runtime/theme'
import { categoriesPage, playPage, sellPage, wishlistPage } from './play'
import { orNull, requestContext, shopnex } from './runtime/shopnex'

const COUNTRY_PREFIX = /^\/[a-z]{2}(?=\/|$)/

async function templateFor(url: URL, settings: Record<string, unknown>): Promise<ThemePage> {
  const path = url.pathname.replace(COUNTRY_PREFIX, '') || '/'
  const [, section, handle] = path.split('/').map((s) => decodeURIComponent(s))
  if (path === '/') return { template: 'index' }
  const own = path === '/play' ? playPage : path === '/wishlist' ? wishlistPage : path === '/sell' ? sellPage : section === 'categories' || (section === 'collections' && !handle) ? categoriesPage : null
  // pages the storefront builds itself (the theme only styles them), shown inside the theme's layout
  if (own) {
    const built = await own(settings)
    return { template: 'account', build: () => built }
  }
  if (section === 'products' && !handle) return (await loadCatalog(url))!
  if (section === 'search') return (await loadCatalog(url, undefined, { search: true }))!
  if (section === 'collections' && handle) {
    return (handle === 'all' ? await loadCatalog(url) : await loadCatalog(url, handle)) ?? { template: '404' }
  }
  if (section === 'products' && handle) {
    const product = await orNull(shopnex.products.getByHandle({ handle }))
    return product ? { template: 'product', product } : { template: '404' }
  }
  if (section === 'pages' && handle) {
    const page = await orNull(shopnex.pages.getByHandle({ handle }))
    return page ? { template: 'page', page } : { template: '404' }
  }
  return { template: '404' }
}

/** The themed response for a storefront URL */
export function pageForPath(url: URL, headers: Headers) {
  const host = headers.get('x-forwarded-host') ?? headers.get('host') ?? url.host
  const proto = headers.get('x-forwarded-proto') ?? url.protocol.replace(':', '')
  return requestContext.run({ host, origin: `${proto}://${host}`, cookie: headers.get('cookie') ?? undefined }, async () => {
    const theme = await loadTheme(url)
    const page = await templateFor(url, theme.settings)
    return render(theme, url, page)
  })
}
