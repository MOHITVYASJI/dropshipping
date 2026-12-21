// The Storefront API the vendored ShopNex runtime expects (shop, products, collections, pages, menu, theme), answered
// from this store's GraphQL. The catalog of a small shop is read whole (cached 20 s) and filtered, sorted and paged here.
import { openfrontClient } from '@/features/storefront/lib/config'
import { NotFound, type Collection, type Menu, type MenuItem, type Page, type Product, type ProductVariant, type Shop, type ThemeDocument } from './sdk'

const REGION = (process.env.NEXT_PUBLIC_DEFAULT_REGION || 'in').toLowerCase()
const FALLBACK_CURRENCY = 'INR'
const CATALOG_LIMIT = 300
const CACHE_MS = 20_000

// ── rich text (Keystone document) → HTML ──────────────────────────────────────

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

function inline(node: any): string {
  if (typeof node.text === 'string') {
    let out = esc(node.text)
    if (node.code) out = `<code>${out}</code>`
    if (node.bold) out = `<strong>${out}</strong>`
    if (node.italic) out = `<em>${out}</em>`
    if (node.underline) out = `<u>${out}</u>`
    if (node.strikethrough) out = `<s>${out}</s>`
    return out
  }
  const children = (node.children ?? []).map(inline).join('')
  // only http(s)/mailto/relative links: the merchant's text is trusted, a pasted javascript: link is not
  if (node.type === 'link' && /^(https?:|mailto:|\/)/i.test(node.href ?? '')) return `<a href="${esc(node.href)}">${children}</a>`
  return children
}

export function documentToHtml(nodes: any[] | null | undefined): string {
  return (nodes ?? [])
    .map((node): string => {
      const children = (node.children ?? []).map(inline).join('')
      switch (node.type) {
        case 'heading':
          return `<h${node.level ?? 2}>${children}</h${node.level ?? 2}>`
        case 'blockquote':
          return `<blockquote>${documentToHtml(node.children)}</blockquote>`
        case 'unordered-list':
          return `<ul>${(node.children ?? []).map((li: any) => `<li>${inline({ children: (li.children ?? []).flatMap((c: any) => c.children ?? [c]) })}</li>`).join('')}</ul>`
        case 'ordered-list':
          return `<ol>${(node.children ?? []).map((li: any) => `<li>${inline({ children: (li.children ?? []).flatMap((c: any) => c.children ?? [c]) })}</li>`).join('')}</ol>`
        default:
          return children ? `<p>${children}</p>` : ''
      }
    })
    .join('')
}

const plain = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

// ── catalog ───────────────────────────────────────────────────────────────────

const CATALOG_QUERY = `
  query ThemeCatalog($cc: String!, $take: Int!) {
    products(where: { status: { equals: published }, isGiftcard: { equals: false } }, take: $take, orderBy: [{ createdAt: desc }]) {
      id handle title thumbnail createdAt updatedAt brand tagLabel specialPrice sellerName
      description { document }
      productCollections { handle }
      productTags { value }
      productImages(orderBy: { order: asc }) { id altText image { url } imagePath }
      productOptions { id title productOptionValues { id value } }
      productVariants {
        id title sku inventoryQuantity allowBackorder
        productOptionValues { id value productOption { id } }
        prices(where: { region: { countries: { some: { iso2: { equals: $cc } } } } }) {
          amount compareAmount currency { code }
          calculatedPrice { calculatedAmount originalAmount currencyCode }
        }
      }
    }
    productRatings
    productCollections(take: 100, orderBy: [{ createdAt: asc }]) { id handle title updatedAt productsCount(where: { status: { equals: published } }) }
  }
`

type Catalog = { products: Product[]; collections: Collection[]; collectionOrder: Map<string, string[]> }
let catalogCache: { at: number; value: Promise<Catalog> } | undefined

const image = (url: string | null | undefined, id: string | null = null, alt: string | null = null) =>
  url ? { id, url, altText: alt, width: null, height: null } : null

function mapProduct(raw: any, ratings: Record<string, { avg: number; count: number }> = {}): Product | null {
  const variants: ProductVariant[] = (raw.productVariants ?? []).flatMap((v: any): ProductVariant[] => {
    const price = v.prices?.[0]
    if (!price) return []
    const now = price.calculatedPrice?.calculatedAmount ?? price.amount
    const was = Math.max(price.calculatedPrice?.originalAmount ?? 0, price.compareAmount ?? 0)
    const currencyCode = (price.calculatedPrice?.currencyCode ?? price.currency?.code ?? FALLBACK_CURRENCY).toUpperCase()
    const selectedOptions = (raw.productOptions ?? []).flatMap((o: any) => {
      const value = (v.productOptionValues ?? []).find((pv: any) => pv.productOption?.id === o.id)
      return value ? [{ name: o.title, value: value.value }] : []
    })
    return [
      {
        id: v.id,
        title: selectedOptions.map((o: any) => o.value).join(' / ') || v.title || 'Default Title',
        sku: v.sku ?? null,
        availableForSale: (v.inventoryQuantity ?? 0) > 0 || !!v.allowBackorder,
        price: { amountMinor: now, currencyCode },
        compareAtPrice: was > now ? { amountMinor: was, currencyCode } : null,
        selectedOptions,
        image: null,
      },
    ]
  })
  if (!variants.length) return null // unpriced in this region: not for sale here

  const options = (raw.productOptions ?? []).map((o: any) => ({
    id: o.id,
    name: o.title,
    optionValues: (o.productOptionValues ?? []).map((ov: any) => ({
      id: ov.id,
      name: ov.value,
      firstSelectableVariantId:
        variants.find((v) => v.selectedOptions.some((s) => s.name === o.title && s.value === ov.value))?.id ?? null,
    })),
  }))
  const images = (raw.productImages ?? []).flatMap((i: any) => {
    const img = image(i.image?.url ?? i.imagePath, i.id, i.altText)
    return img ? [img] : []
  })
  const featuredImage = images[0] ?? image(raw.thumbnail)
  const descriptionHtml = documentToHtml(raw.description?.document)
  const prices = variants.map((v) => v.price.amountMinor)
  const currencyCode = variants[0]!.price.currencyCode
  const compare = variants.flatMap((v) => (v.compareAtPrice ? [v.compareAtPrice.amountMinor] : []))
  return {
    id: raw.id,
    handle: raw.handle,
    title: raw.title,
    description: plain(descriptionHtml),
    descriptionHtml,
    vendor: raw.brand ?? '',
    productType: '',
    tags: (raw.productTags ?? []).map((t: any) => t.value),
    availableForSale: variants.some((v) => v.availableForSale),
    options,
    variants,
    priceRange: {
      minVariantPrice: { amountMinor: Math.min(...prices), currencyCode },
      maxVariantPrice: { amountMinor: Math.max(...prices), currencyCode },
    },
    compareAtPriceRange: compare.length
      ? {
          minVariantPrice: { amountMinor: Math.min(...compare), currencyCode },
          maxVariantPrice: { amountMinor: Math.max(...compare), currencyCode },
        }
      : null,
    featuredImage,
    images: images.length ? images : featuredImage ? [featuredImage] : [],
    collectionHandles: (raw.productCollections ?? []).map((c: any) => c.handle),
    seo: { title: null, description: null },
    // What cards show: the real average of approved reviews, how many rated, the admin's tag and special-price switch
    customFields: {
      ...(ratings[raw.id]?.count ? { _rating: ratings[raw.id]!.avg, _rating_count: ratings[raw.id]!.count } : {}),
      ...(raw.tagLabel ? { _badge: raw.tagLabel } : {}),
      ...(raw.sellerName ? { _seller: raw.sellerName } : {}),
      ...(raw.specialPrice ? { _special_price: true } : {}),
    },
    createdAt: new Date(raw.createdAt).toISOString(),
    updatedAt: new Date(raw.updatedAt).toISOString(),
  }
}

function catalog(): Promise<Catalog> {
  if (catalogCache && Date.now() - catalogCache.at < CACHE_MS) return catalogCache.value
  const value = openfrontClient
    .request(CATALOG_QUERY, { cc: REGION, take: CATALOG_LIMIT })
    .then((data: any): Catalog => {
      const products = (data.products as any[]).flatMap((p) => mapProduct(p, data.productRatings) ?? [])
      const collections: Collection[] = (data.productCollections as any[]).map((c) => ({
        id: c.id,
        handle: c.handle,
        title: c.title,
        description: '',
        descriptionHtml: '',
        image: null,
        seo: { title: null, description: null },
        updatedAt: new Date(c.updatedAt).toISOString(),
      }))
      return { products, collections, collectionOrder: new Map() }
    })
  catalogCache = { at: Date.now(), value }
  value.catch(() => {
    if (catalogCache?.value === value) catalogCache = undefined // a failed read is retried on the next request
  })
  return value
}

// ── lists ─────────────────────────────────────────────────────────────────────

const page = <T>(all: T[], first = 20, after?: string) => {
  const start = after ? Math.max(0, Number.parseInt(Buffer.from(after, 'base64url').toString(), 10) || 0) : 0
  const end = start + first
  return {
    nodes: all.slice(start, end),
    pageInfo: { hasNextPage: end < all.length, endCursor: end < all.length ? Buffer.from(String(end)).toString('base64url') : null },
  }
}

const cheapest = (p: Product) => p.priceRange.minVariantPrice.amountMinor

// ── shop, pages, menus, theme state ───────────────────────────────────────────

const SHOP_QUERY = `{ stores(take: 1) { id name defaultCurrencyCode homepageTitle homepageDescription } }`
const ONLINE_STORE_QUERY = `{ onlineStores(take: 1) { id themeId enabled document files filesVersion menus } }`
const ONLINE_STORE_DRAFT_QUERY = `{ onlineStores(take: 1) { id themeId enabled document draftDocument files draftFiles filesVersion menus } }`

type OnlineStoreRow = {
  id: string
  themeId: string
  enabled: boolean
  document: ThemeDocument | null
  draftDocument?: ThemeDocument | null
  files: Record<string, string> | null
  draftFiles?: Record<string, string> | null
  filesVersion: number
  menus: Record<string, { title: string; items: MenuInput[] }> | null
}
type MenuInput = { title: string; type?: MenuItem['type']; handle?: string; url?: string; items?: MenuInput[] }

async function onlineStore(draft = false, headers?: Record<string, string>): Promise<OnlineStoreRow | null> {
  const data = await openfrontClient.request(draft ? ONLINE_STORE_DRAFT_QUERY : ONLINE_STORE_QUERY, {}, headers)
  return data.onlineStores?.[0] ?? null
}

const iso = (d: unknown) => new Date(d as string).toISOString()

function toMenuItem(input: MenuInput, path: string, all: Catalog, pages: Page[]): MenuItem | null {
  const type = input.type ?? 'http'
  let url = input.url ?? '/'
  let handle: string | null = null
  let resourceId: string | null = null
  if (type === 'frontpage') url = '/'
  else if (type === 'catalog') url = '/collections/all'
  else if (type === 'search') url = '/search'
  else if (type === 'collection' || type === 'product' || type === 'page') {
    handle = input.handle ?? null
    const found =
      type === 'collection'
        ? all.collections.find((c) => c.handle === handle)
        : type === 'product'
          ? all.products.find((p) => p.handle === handle)
          : pages.find((p) => p.handle === handle)
    if (!found) return null // a link to something deleted or hidden is left out, like ShopNex does
    resourceId = found.id
    url = `/${type === 'collection' ? 'collections' : type === 'product' ? 'products' : 'pages'}/${handle}`
  }
  return {
    id: path,
    title: input.title,
    type,
    url,
    resourceId,
    handle,
    items: (input.items ?? []).flatMap((child, i) => toMenuItem(child, `${path}.${i}`, all, pages) ?? []) as any,
  }
}

async function contentPages(): Promise<Page[]> {
  const data = await openfrontClient.request(
    `{ contentPages(take: 100, orderBy: [{ title: asc }]) { id handle title body seoTitle seoDescription createdAt updatedAt } }`,
  )
  return (data.contentPages as any[]).map((p) => ({
    id: p.id,
    handle: p.handle,
    title: p.title,
    body: p.body ?? '',
    bodySummary: plain(p.body ?? '').slice(0, 200),
    seo: { title: p.seoTitle || null, description: p.seoDescription || null },
    createdAt: iso(p.createdAt),
    updatedAt: iso(p.updatedAt),
  }))
}

const DEFAULT_MENUS = (policies: boolean) => ({
  'main-menu': {
    title: 'Main menu',
    items: [{ title: 'Home', type: 'frontpage' }, { title: 'Shop all', type: 'catalog' }],
  },
  footer: {
    title: 'Footer',
    items: policies
      ? [
          { title: 'Shipping', url: '/policies/shipping' },
          { title: 'Returns', url: '/policies/returns' },
          { title: 'Privacy', url: '/policies/privacy' },
          { title: 'Terms', url: '/policies/terms' },
        ]
      : [],
  },
}) as Record<string, { title: string; items: MenuInput[] }>

// ── the API ───────────────────────────────────────────────────────────────────

export const storefrontApi = {
  shop: {
    async get(): Promise<Shop> {
      const data = await openfrontClient.request(SHOP_QUERY)
      const s = data.stores?.[0]
      return {
        id: s?.id ?? 'store',
        name: s?.name ?? 'Store',
        handle: 'store',
        currencyCode: (s?.defaultCurrencyCode ?? FALLBACK_CURRENCY).toUpperCase(),
        languageCode: 'en',
        languages: [],
        seo: { title: s?.homepageTitle || null, description: s?.homepageDescription || null },
        cookieBanner: false,
        customerAccounts: true,
        shipToCountries: [],
        scripts: [],
      }
    },
  },

  products: {
    async list(args: {
      first?: number
      after?: string
      collection?: string
      sortKey?: 'CREATED_AT' | 'TITLE' | 'PRICE' | 'MANUAL'
      reverse?: boolean
      query?: string
      tag?: string[]
      // shortcut: we have no vendor/type fields, so these filters are accepted and ignored
      vendor?: string[]
      productType?: string[]
      minPrice?: number
      maxPrice?: number
      available?: boolean
    }) {
      const { products } = await catalog()
      const words = (args.query ?? '').toLowerCase().split(/\s+/).filter(Boolean)
      let list = products.filter((p) => {
        if (args.collection && args.collection !== 'all' && !p.collectionHandles.includes(args.collection)) return false
        if (args.tag?.length && !args.tag.some((t) => p.tags.includes(t))) return false
        if (args.available && !p.availableForSale) return false
        if (args.minPrice != null && p.priceRange.maxVariantPrice.amountMinor < args.minPrice) return false
        if (args.maxPrice != null && p.priceRange.minVariantPrice.amountMinor > args.maxPrice) return false
        const haystack = `${p.title} ${p.tags.join(' ')} ${p.variants.map((v) => v.sku ?? '').join(' ')}`.toLowerCase()
        return words.every((w) => haystack.includes(w))
      })
      const sign = args.reverse ? -1 : 1
      if (args.sortKey === 'TITLE') list = [...list].sort((a, b) => sign * a.title.localeCompare(b.title))
      else if (args.sortKey === 'PRICE') list = [...list].sort((a, b) => sign * (cheapest(a) - cheapest(b)))
      else if (args.sortKey === 'CREATED_AT') list = [...list].sort((a, b) => sign * (+new Date(a.createdAt) - +new Date(b.createdAt)))
      return page(list, args.first, args.after)
    },
    async getByHandle({ handle }: { handle: string }) {
      const found = (await catalog()).products.find((p) => p.handle === handle)
      if (!found) throw new NotFound()
      return found
    },
    async facets(args: { collection?: string; query?: string }) {
      const { nodes } = await storefrontApi.products.list({ ...args, first: 100 })
      const tags = new Map<string, number>()
      for (const p of nodes) for (const t of p.tags) tags.set(t, (tags.get(t) ?? 0) + 1)
      const prices = nodes.flatMap((p) => [p.priceRange.minVariantPrice, p.priceRange.maxVariantPrice])
      return {
        vendors: [],
        productTypes: [],
        tags: [...tags].map(([value, count]) => ({ value, count })),
        price: prices.length
          ? {
              min: prices.reduce((a, b) => (b.amountMinor < a.amountMinor ? b : a)),
              max: prices.reduce((a, b) => (b.amountMinor > a.amountMinor ? b : a)),
            }
          : null,
      }
    },
  },

  collections: {
    async list({ first, after }: { first?: number; after?: string } = {}) {
      return page((await catalog()).collections, first, after)
    },
    async getByHandle({ handle }: { handle: string }) {
      const found = (await catalog()).collections.find((c) => c.handle === handle)
      if (!found) throw new NotFound()
      return found
    },
  },

  pages: {
    async list({ first, after }: { first?: number; after?: string } = {}) {
      return page(await contentPages(), first, after)
    },
    async getByHandle({ handle }: { handle: string }) {
      const found = (await contentPages()).find((p) => p.handle === handle)
      if (!found) throw new NotFound()
      return found
    },
  },

  menu: {
    async get({ handle }: { handle: string }): Promise<Menu> {
      const [all, pages, store] = await Promise.all([catalog(), contentPages(), onlineStore()])
      const menus = { ...DEFAULT_MENUS(true), ...(store?.menus ?? {}) }
      const menu = menus[handle]
      if (!menu) throw new NotFound()
      return {
        id: handle,
        handle,
        title: menu.title,
        items: menu.items.flatMap((item, i) => toMenuItem(item, `${handle}.${i}`, all, pages) ?? []) as any,
      }
    },
  },

  theme: {
    /** The live theme and its settings; with a preview token, the editor's draft (the caller must have checked the token) */
    async current({ previewToken, headers }: { previewToken?: string; headers?: Record<string, string> } = {}) {
      const store = await onlineStore(!!previewToken, headers)
      const enabled = !!store && !!store.themeId && (store.enabled || !!previewToken)
      const document = previewToken ? (store?.draftDocument ?? store?.document ?? null) : (store?.document ?? null)
      const files = previewToken ? (store?.draftFiles ?? store?.files) : store?.files
      return {
        themeId: enabled ? store!.themeId : null,
        document: enabled ? document : null,
        preview: !!previewToken,
        files: enabled && files && Object.keys(files).length ? { copyId: store!.id, version: store!.filesVersion } : null,
      }
    },
    async files({ previewToken, headers }: { previewToken?: string; headers?: Record<string, string> } = {}) {
      const store = await onlineStore(!!previewToken, headers)
      const files = (previewToken ? (store?.draftFiles ?? store?.files) : store?.files) ?? {}
      return { files }
    },
  },
}
