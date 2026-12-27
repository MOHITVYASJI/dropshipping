// What the theme's scripts need to draw one product card.
import { priceOf } from './play'
import type { Product } from './sdk'

export const card = (p: Product) => {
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
