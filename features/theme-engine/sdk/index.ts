// Adapted from @shopnex/storefront-sdk (MIT, see third-party/shopnex-LICENSE): the schemas and theme helpers only;
// the HTTP client is replaced by the in-process adapter in ../api.ts.
export * from './schemas'
export * from './theme'
export { LANGUAGE_HEADER } from './constants'

/** What the theme runtime catches from the adapter (ShopNex's was oRPC's) */
export class ORPCError extends Error {
  constructor(readonly code: string, message?: string) {
    super(message ?? code)
  }
}

export type StorefrontClient = typeof import('../api').storefrontApi

export class NotFound extends ORPCError {
  constructor() {
    super('NOT_FOUND')
  }
}
