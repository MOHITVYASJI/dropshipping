// Product cards for the theme's scripts: recently viewed, suggestions, the wishlist page.
//   ?handles=a,b,c        those products, in that order
//   ?similar=a,b&limit=6  products from the same collections as those, minus them (newest first)
import { NextResponse } from 'next/server'
import { storefrontApi } from '@/features/theme-engine/api'
import { priceOf } from '@/features/theme-engine/play'
import type { Product } from '@/features/theme-engine/sdk'

const list = (v: string | null) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 30)

const card = (p: Product) => {
  const now = p.priceRange.minVariantPrice.amountMinor
  const was = p.compareAtPriceRange?.maxVariantPrice.amountMinor ?? 0
  return {
    id: p.id,
    handle: p.handle,
    title: p.title,
    brand: p.vendor,
    image: p.featuredImage?.url ?? '',
    price: priceOf(p),
    was: was > now ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: p.priceRange.minVariantPrice.currencyCode }).format(was / 100) : '',
    off: was > now ? Math.round(((was - now) / was) * 100) : 0,
    badge: String(p.customFields._badge ?? ''),
    rating: Number(p.customFields._rating ?? 0),
    ratingCount: Number(p.customFields._rating_count ?? 0),
    special: Boolean(p.customFields._special_price),
  }
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  const handles = list(q.get('handles'))
  const similar = list(q.get('similar'))
  const limit = Math.min(Math.max(Number(q.get('limit')) || 6, 1), 24)
  const { nodes } = await storefrontApi.products.list({ first: 300 })
  let out: Product[]
  if (handles.length) out = handles.flatMap((h) => nodes.find((p) => p.handle === h) ?? [])
  else {
    const seen = nodes.filter((p) => similar.includes(p.handle))
    const wanted = new Set(seen.flatMap((p) => p.collectionHandles))
    out = nodes.filter((p) => !similar.includes(p.handle) && p.collectionHandles.some((c) => wanted.has(c))).slice(0, limit)
    // Nothing in common (or nothing viewed): top up with the newest products
    if (out.length < limit) out = [...out, ...nodes.filter((p) => !similar.includes(p.handle) && !out.includes(p))].slice(0, limit)
  }
  return NextResponse.json({ products: out.map(card) }, { headers: { 'cache-control': 'public, s-maxage=20, stale-while-revalidate=60' } })
}
