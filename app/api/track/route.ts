// Storefront behaviour events (product viewed, added to cart, searched). Anyone may send them, so sizes are capped,
// the type is checked and one address gets a limited number a minute.
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'

export const dynamic = 'force-dynamic'
const TYPES = new Set(['view', 'cart', 'search', 'visit', 'order'])
const seen = new Map<string, { n: number; reset: number }>()

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0]!.trim() || 'local'
  const now = Date.now()
  const hit = seen.get(ip)
  if (!hit || hit.reset < now) {
    if (seen.size > 5000) seen.clear() // shortcut: forgets everyone at once, fine at this size
    seen.set(ip, { n: 1, reset: now + 60_000 })
  } else if (++hit.n > 60) return new NextResponse(null, { status: 429 })

  const b = await req.json().catch(() => null)
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
  if (!b || !TYPES.has(b.t)) return new NextResponse(null, { status: 400 })
  const p = (keystoneContext.sudo() as any).prisma
  let productId = str(b.p, 40)
  if (b.t === 'cart') {
    const variant = await p.productVariant.findUnique({ where: { id: str(b.v, 40) }, select: { productId: true } })
    productId = variant?.productId ?? ''
  }
  const query = b.t === 'search' ? str(b.q, 80) : ''
  const needsProduct = b.t === 'view' || b.t === 'cart'
  if ((b.t === 'search' && !query) || (needsProduct && !productId)) return new NextResponse(null, { status: 400 })
  // Where the visitor came from: the first ad they clicked in the last 30 days, kept by the browser (themes/shopeeasy/src/track.ts)
  const u = b.u && typeof b.u === 'object' ? b.u : {}
  const ad = { source: str(u.s, 80), campaign: str(u.c, 80), content: str(u.m, 80), placement: str(u.t, 80) }
  const base = { type: b.t, productId, query, results: b.t === 'search' && Number.isInteger(b.n) ? b.n : null, sid: str(b.sid, 40), ...ad }
  const pixel = process.env.META_PIXEL_ID || null

  if (b.t === 'order') {
    const orderId = str(b.o, 40)
    // The value is worked out here from the order's own lines, never taken from the browser
    const lines = orderId ? await p.orderLineItem.findMany({ where: { orderId }, select: { quantity: true, moneyAmountId: true } }) : []
    if (!lines.length) return new NextResponse(null, { status: 400 })
    const money = await p.orderMoneyAmount.findMany({ where: { id: { in: lines.map((l: any) => l.moneyAmountId).filter(Boolean) } }, select: { id: true, amount: true } })
    const unit = new Map<string, number>(money.map((m: any) => [m.id, m.amount ?? 0]))
    const value = lines.reduce((sum: number, l: any) => sum + (unit.get(l.moneyAmountId) ?? 0) * l.quantity, 0)
    // One event per order, even when the confirmation page is reloaded
    if (!(await p.shopEvent.findFirst({ where: { type: 'order', orderId }, select: { id: true } }))) await p.shopEvent.create({ data: { ...base, orderId, value } })
    return NextResponse.json({ pixel, value: value / 100, currency: 'INR' })
  }
  await p.shopEvent.create({ data: base })
  return new NextResponse(null, { status: 204 })
}
