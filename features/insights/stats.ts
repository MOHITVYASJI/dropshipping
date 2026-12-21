// The numbers behind Dashboard → Insights and the "bought together" ranking. Plain counting, no model: a small shop
// has far too few orders for a trained model to beat these.
export type Ev = { type: 'view' | 'cart' | 'search'; productId: string; query: string; results: number | null }

/** For each product: views, add-to-carts and the share of viewers who added it, most viewed first */
export function funnel(events: Ev[], sold: Map<string, number>) {
  const row = new Map<string, { id: string; views: number; carts: number; sold: number }>()
  const get = (id: string) => row.get(id) ?? (row.set(id, { id, views: 0, carts: 0, sold: sold.get(id) ?? 0 }), row.get(id)!)
  for (const e of events) if (e.productId && e.type !== 'search') get(e.productId)[e.type === 'view' ? 'views' : 'carts']++
  return [...row.values()].map((r) => ({ ...r, cartRate: r.views ? Math.round((100 * r.carts) / r.views) : 0 })).sort((a, b) => b.views - a.views)
}

/** What people search for, and the searches that found nothing (those are products or words the shop is missing) */
export function searches(events: Ev[]) {
  const by = new Map<string, { q: string; n: number; empty: number }>()
  for (const e of events) {
    if (e.type !== 'search' || !e.query) continue
    const q = e.query.toLowerCase().trim()
    const r = by.get(q) ?? { q, n: 0, empty: 0 }
    r.n++
    if (e.results === 0) r.empty++
    by.set(q, r)
  }
  const all = [...by.values()].sort((a, b) => b.n - a.n)
  return { top: all.slice(0, 15), empty: all.filter((r) => r.empty > 0).sort((a, b) => b.empty - a.empty).slice(0, 15) }
}

/** product id → (other product id → number of orders that had both) */
export function togetherCounts(baskets: string[][]) {
  const out = new Map<string, Map<string, number>>()
  for (const basket of baskets) {
    const ids = [...new Set(basket)]
    for (const a of ids) for (const b of ids) if (a !== b) out.set(a, (out.get(a) ?? out.set(a, new Map()).get(a)!).set(b, (out.get(a)?.get(b) ?? 0) + 1))
  }
  return out
}

export function topPairs(baskets: string[][], limit = 10) {
  const pairs: { a: string; b: string; n: number }[] = []
  for (const [a, m] of togetherCounts(baskets)) for (const [b, n] of m) if (a < b) pairs.push({ a, b, n })
  return pairs.sort((x, y) => y.n - x.n).slice(0, limit)
}
