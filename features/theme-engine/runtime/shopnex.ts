// The seam between the (vendored) ShopNex storefront runtime and this store: where ShopNex's runtime asked its Storefront
// API over HTTP, we answer in-process from our own data (../api.ts). Everything else in runtime/ is ShopNex's, unchanged.
import { AsyncLocalStorage } from 'node:async_hooks'
import { NotFound } from '../sdk'

export { NotFound }
import { storefrontApi } from '../api'

export const requestContext = new AsyncLocalStorage<{
  host: string
  origin: string
  country?: string
  language?: string
  /** The visitor's cookies: the editor's preview needs the staff session to read the draft */
  cookie?: string
}>()

/** The origin buyers see (their host, from the proxy's x-forwarded headers), never the node server's own address */
export const publicOrigin = (url: URL) => requestContext.getStore()?.origin ?? url.origin

export const shopnex = storefrontApi

// Theme scripts call the cart on the page's own origin (cookie carts, see app/api/v1/storefront/carts)
export const browserConfig = { baseUrl: '', publishableKey: null as string | null }
export const browserBaseUrl = () => ''

/** The result, or null when the API answers NOT_FOUND (unknown handle). Other errors are thrown. */
export async function orNull<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request
  } catch (error) {
    if (error instanceof NotFound) return null
    throw error
  }
}

