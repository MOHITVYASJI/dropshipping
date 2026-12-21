// Storefront behaviour events (product viewed, added to cart, searched). Anyone may send them, so sizes are capped,
// the type is checked and one address gets a limited number a minute.
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'

export const dynamic = 'force-dynamic'
const TYPES = new Set(['view', 'cart', 'search'])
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
  if ((b.t === 'search' && !query) || (b.t !== 'search' && !productId)) return new NextResponse(null, { status: 400 })
  await p.shopEvent.create({ data: { type: b.t, productId, query, results: b.t === 'search' && Number.isInteger(b.n) ? b.n : null, sid: str(b.sid, 40) } })
  return new NextResponse(null, { status: 204 })
}
