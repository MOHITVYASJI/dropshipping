import { headers } from 'next/headers'
import type { IncomingMessage } from 'node:http'
import { keystoneContext } from '@/features/keystone/context'
import { permissions } from '@/features/keystone/access'
import { adReport, type Row } from '@/features/ads/report'

export const dynamic = 'force-dynamic'
const DAYS = 30
const TAGS = 'utm_source=facebook&utm_medium=paid&utm_campaign={{campaign.name}}&utm_content={{ad.name}}&utm_term={{placement}}'

const inr = (n: number | null) => (n == null ? '-' : '₹' + new Intl.NumberFormat('en-IN').format(Math.round(n)))
function Table({ title, note, rows, spend }: { title: string; note?: string; rows: Row[]; spend?: boolean }) {
  return (
    <section className="rounded-xl border p-4">
      <h2 className="font-semibold">{title}</h2>
      {note && <p className="mb-2 text-xs text-muted-foreground">{note}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1 pr-3 font-medium">Name</th>
              {spend && <><th className="pr-3 font-medium">Spent</th><th className="pr-3 font-medium">Meta clicks</th></>}
              <th className="pr-3 font-medium">Visitors</th><th className="pr-3 font-medium">Added to cart</th><th className="pr-3 font-medium">Orders</th><th className="pr-3 font-medium">Sales</th>
              {spend && <><th className="pr-3 font-medium">ROAS</th><th className="pr-3 font-medium">Cost/order</th><th className="font-medium">Cost/visitor</th></>}
            </tr>
          </thead>
          <tbody>
            {rows.length ? rows.map((r) => (
              <tr key={r.name} className="border-t">
                <td className="py-1.5 pr-3">{r.name}</td>
                {spend && <><td className="pr-3">{inr(r.spend)}</td><td className="pr-3">{r.clicks || '-'}</td></>}
                <td className="pr-3">{r.visitors}</td><td className="pr-3">{r.carts}</td><td className="pr-3">{r.orders}</td><td className="pr-3">{inr(r.revenue)}</td>
                {spend && <><td className="pr-3">{r.roas == null ? '-' : `${r.roas}x`}</td><td className="pr-3">{inr(r.costPerOrder)}</td><td>{inr(r.costPerVisitor)}</td></>}
              </tr>
            )) : <tr><td colSpan={9} className="py-3 text-muted-foreground">Nothing yet. Add the tags below to your ads and numbers appear as people click.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default async function Page() {
  const h = await headers()
  const context = await keystoneContext.withRequest({ headers: { cookie: h.get('cookie') || '' }, method: 'GET', url: '/' } as IncomingMessage)
  if (!permissions.canManageProducts({ session: context.session } as any)) return <div className="p-8">You do not have access to Ads.</div>

  const p = (keystoneContext.sudo() as any).prisma
  const since = new Date(Date.now() - DAYS * 864e5)
  const [events, spends] = await Promise.all([
    p.shopEvent.findMany({ where: { createdAt: { gte: since }, campaign: { not: '' } }, take: 50000, select: { type: true, campaign: true, content: true, placement: true, sid: true, orderId: true, value: true } }),
    p.adSpend.findMany({ where: { day: { gte: since } }, select: { campaign: true, amountRupees: true, impressions: true, clicks: true } }),
  ])
  const r = adReport(events, spends)
  const total = r.campaigns.reduce((a, c) => ({ spend: a.spend + c.spend, revenue: a.revenue + c.revenue, orders: a.orders + c.orders, visitors: a.visitors + c.visitors }), { spend: 0, revenue: 0, orders: 0, visitors: 0 })

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold">Meta ads</h1>
        <p className="text-sm text-muted-foreground">Last {DAYS} days. Spent {inr(total.spend)}, {total.visitors} visitors from ads, {total.orders} orders, {inr(total.revenue)} sales{total.spend ? `, ROAS ${Math.round((total.revenue / total.spend) * 100) / 100}x` : ''}.</p>
      </div>
      <Table title="Campaigns" note="Spent comes from Ad spend entries (Dashboard → Ad spend): enter the campaign name exactly as in Ads Manager. ROAS = sales ÷ spent." rows={r.campaigns} spend />
      <div className="grid gap-4 lg:grid-cols-2">
        <Table title="Where the ads were shown" note="Placement: Facebook feed, Instagram reels, stories..." rows={r.placements} />
        <Table title="Which ad" note="The ad name from Ads Manager." rows={r.ads} />
      </div>
      <section className="rounded-xl border p-4">
        <h2 className="font-semibold">Set it up once per ad</h2>
        <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
          <li>In Ads Manager, open the ad → <b>Tracking</b> → <b>URL parameters</b> and paste this (Meta fills the names in by itself):</li>
        </ol>
        <code className="mt-2 block break-all rounded bg-muted p-2 text-xs">{TAGS}</code>
        <ol start={2} className="mt-2 list-decimal space-y-1 pl-5 text-sm">
          <li>Every day, or once a week, add the spend of each campaign under <b>Ad spend</b> (amount, optional impressions and clicks from Ads Manager).</li>
          <li>For Meta to find buyers for you, give the Pixel ID to be set as <code>META_PIXEL_ID</code> on the server. The shop then sends ViewContent, AddToCart and Purchase.</li>
        </ol>
        <p className="mt-2 text-xs text-muted-foreground">Visitors are counted per browser, and an order is credited to the last ad that browser clicked in the previous 30 days. Meta&apos;s own report can show slightly different numbers.</p>
      </section>
    </div>
  )
}
