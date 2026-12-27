import { headers } from 'next/headers'
import type { IncomingMessage } from 'node:http'
import { keystoneContext } from '@/features/keystone/context'
import { permissions } from '@/features/keystone/access'
import { funnel, searches, topPairs } from '@/features/insights/stats'

export const dynamic = 'force-dynamic'
const DAYS = 30

const Table = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => (
  <table className="w-full text-sm">
    <thead><tr className="text-left text-muted-foreground">{head.map((h, i) => <th key={i} className="py-1 pr-4 font-medium">{h}</th>)}</tr></thead>
    <tbody>{rows.length ? rows.map((r, i) => <tr key={i} className="border-t">{r.map((c, j) => <td key={j} className="py-1.5 pr-4">{c}</td>)}</tr>) : <tr><td className="py-3 text-muted-foreground" colSpan={head.length}>Nothing yet. Numbers appear as visitors browse the store.</td></tr>}</tbody>
  </table>
)
const Card = ({ title, note, children }: { title: string; note: string; children: React.ReactNode }) => (
  <section className="rounded-xl border p-4"><h2 className="font-semibold">{title}</h2><p className="mb-3 text-xs text-muted-foreground">{note}</p>{children}</section>
)

export default async function Page() {
  const h = await headers()
  const context = await keystoneContext.withRequest({ headers: { cookie: h.get('cookie') || '' }, method: 'GET', url: '/' } as IncomingMessage)
  if (!permissions.canManageProducts({ session: context.session } as any)) return <div className="p-8">You do not have access to Insights.</div>

  const p = (keystoneContext.sudo() as any).prisma
  const since = new Date(Date.now() - DAYS * 864e5)
  const events = await p.shopEvent.findMany({ where: { createdAt: { gte: since } }, take: 50000, select: { type: true, productId: true, query: true, results: true } })
  const lines = await p.orderLineItem.findMany({ where: { createdAt: { gte: since } }, take: 5000, select: { productVariantId: true, quantity: true, orderId: true } })
  const variants = await p.productVariant.findMany({ where: { id: { in: [...new Set(lines.map((l: any) => l.productVariantId).filter(Boolean))] } }, select: { id: true, productId: true } })
  const productOf = new Map<string, string>(variants.map((v: any) => [v.id, v.productId]))
  const sold = new Map<string, number>()
  const orders = new Map<string, string[]>()
  for (const l of lines) {
    const pid = productOf.get(l.productVariantId)
    if (!pid) continue
    sold.set(pid, (sold.get(pid) ?? 0) + l.quantity)
    orders.set(l.orderId, [...(orders.get(l.orderId) ?? []), pid])
  }
  const rows = funnel(events, sold).slice(0, 20)
  const pairs = topPairs([...orders.values()])
  const ids = [...new Set([...rows.map((r) => r.id), ...pairs.flatMap((x) => [x.a, x.b])])]
  const names = new Map<string, string>((await p.product.findMany({ where: { id: { in: ids } }, select: { id: true, title: true } })).map((x: any) => [x.id, x.title]))
  const name = (id: string) => names.get(id) ?? 'Removed product'
  const s = searches(events)
  const total = (t: string) => events.filter((e: any) => e.type === t).length

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-8">
      <div><h1 className="text-2xl font-bold">Insights</h1><p className="text-sm text-muted-foreground">What visitors did in the last {DAYS} days: {total('view')} product views, {total('cart')} add to cart, {total('search')} searches.</p></div>
      <Card title="Products: views to cart to sold" note="A product with many views and a low cart share needs a better photo, price or description. Sold counts units in the same period.">
        <Table head={['Product', 'Views', 'Added to cart', 'Cart share', 'Sold']} rows={rows.map((r) => [name(r.id), r.views, r.carts, `${r.cartRate}%`, r.sold])} />
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Searches with no result" note="People looked for these and found nothing. Add the product, or add the word to a product's tags.">
          <Table head={['Search', 'Times']} rows={s.empty.map((r) => [r.q, r.empty])} />
        </Card>
        <Card title="Top searches" note="What customers type in the search bar.">
          <Table head={['Search', 'Times']} rows={s.top.map((r) => [r.q, r.n])} />
        </Card>
      </div>
      <Card title="Bought together" note="Pairs that were in the same order. The product page shows these first under Similar products.">
        <Table head={['Product', 'Product', 'Orders']} rows={pairs.map((x) => [name(x.a), name(x.b), x.n])} />
      </Card>
    </div>
  )
}
