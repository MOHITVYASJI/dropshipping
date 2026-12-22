// Sets what was spent on Meta ads against what the ads' visitors did on the shop. Visitors are counted once per browser.
export type AdEvent = { type: string; campaign: string; content: string; placement: string; sid: string; orderId: string; value: number | null }
export type Spend = { campaign: string; amountRupees: number; impressions: number | null; clicks: number | null }
export type Row = { name: string; spend: number; impressions: number; clicks: number; visitors: number; carts: number; orders: number; revenue: number; roas: number | null; costPerOrder: number | null; costPerVisitor: number | null }

const norm = (s: string) => s.trim().toLowerCase()
const round = (n: number) => Math.round(n * 100) / 100

function group(events: AdEvent[], by: (e: AdEvent) => string, spends: Spend[] = [], spendKey: (s: Spend) => string = (s) => s.campaign): Row[] {
  const rows = new Map<string, { name: string; vis: Set<string>; cart: Set<string>; orders: Set<string>; revenue: number; spend: number; imp: number; clk: number }>()
  const row = (name: string) => {
    const k = norm(name)
    if (!rows.has(k)) rows.set(k, { name: name.trim(), vis: new Set(), cart: new Set(), orders: new Set(), revenue: 0, spend: 0, imp: 0, clk: 0 })
    return rows.get(k)!
  }
  for (const e of events) {
    const name = by(e)
    if (!name.trim()) continue
    const r = row(name)
    if (e.type === 'order') {
      if (e.orderId && !r.orders.has(e.orderId)) (r.orders.add(e.orderId), (r.revenue += (e.value ?? 0) / 100))
    } else {
      r.vis.add(e.sid || `anon-${r.vis.size}`)
      if (e.type === 'cart') r.cart.add(e.sid)
    }
  }
  for (const s of spends) {
    const r = row(spendKey(s))
    r.spend += s.amountRupees
    r.imp += s.impressions ?? 0
    r.clk += s.clicks ?? 0
  }
  return [...rows.values()]
    .map((r) => ({
      name: r.name, spend: r.spend, impressions: r.imp, clicks: r.clk, visitors: r.vis.size, carts: r.cart.size, orders: r.orders.size, revenue: round(r.revenue),
      roas: r.spend ? round(r.revenue / r.spend) : null,
      costPerOrder: r.spend && r.orders.size ? round(r.spend / r.orders.size) : null,
      costPerVisitor: r.spend && r.vis.size ? round(r.spend / r.vis.size) : null,
    }))
    .sort((a, b) => b.spend - a.spend || b.visitors - a.visitors)
}

export const adReport = (all: AdEvent[], spends: Spend[]) => {
  const events = all.filter((e) => e.campaign.trim()) // events without a campaign are ordinary visitors, not ad traffic
  return {
  campaigns: group(events, (e) => e.campaign, spends),
  placements: group(events, (e) => e.placement),
  ads: group(events, (e) => e.content),
  }
}
