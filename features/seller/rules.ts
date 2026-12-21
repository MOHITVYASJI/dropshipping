// The rules of the student marketplace that are plain arithmetic and checking, kept apart from the route so they can be tested.

/** What the seller keeps of one sale, in paise. The store's commission is rounded up, so the seller never gets a fraction too much. */
export const sellerShare = (grossPaise: number, commissionPercent: number) => grossPaise - Math.ceil((grossPaise * commissionPercent) / 100)

/** Totals for the earnings tab, all in paise. `lines` are the gross amounts of non-cancelled sales; payouts are whole rupees. */
export function earnings(lines: number[], commissionPercent: number, payoutRupees: number[]) {
  const gross = lines.reduce((n, g) => n + g, 0)
  const net = lines.reduce((n, g) => n + sellerShare(g, commissionPercent), 0)
  const paid = payoutRupees.reduce((n, r) => n + r, 0) * 100
  return { gross, commission: gross - net, net, paid, balance: net - paid }
}

export type Listing = { title: string; description: string; price: number; mrp: number | null; stock: number; collection: string }

const whole = (v: unknown) => (typeof v === 'string' && /^\d{1,7}$/.test(v.trim()) ? Number(v.trim()) : NaN)

/** A product a seller submits: text trimmed, numbers whole rupees / units. `error` is a sentence for the seller. */
export function checkListing(input: Record<string, unknown>): { error: string } | { value: Listing } {
  const text = (k: string) => (typeof input[k] === 'string' ? (input[k] as string).trim() : '')
  const title = text('title')
  if (title.length < 3 || title.length > 80) return { error: 'The product name must be 3 to 80 letters' }
  const description = text('description')
  if (description.length < 10 || description.length > 1500) return { error: 'Describe the product in 10 to 1500 letters' }
  const price = whole(input.price)
  if (!(price >= 1 && price <= 100000)) return { error: 'The price must be a whole number of rupees from 1 to 100000' }
  const mrpText = text('mrp')
  const mrp = mrpText ? whole(mrpText) : null
  if (mrp !== null && !(mrp > price && mrp <= 1000000)) return { error: 'The cut price (MRP) must be higher than your price, or empty' }
  const stock = whole(input.stock)
  if (!(stock >= 1 && stock <= 999)) return { error: 'Stock must be a whole number from 1 to 999' }
  return { value: { title, description, price, mrp, stock, collection: text('collection') } }
}

/** A readable, unique-enough web name: "Sunset Painting" → "sunset-painting-k3f9" */
export const handleFor = (title: string, suffix: string) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'item'}-${suffix}`
