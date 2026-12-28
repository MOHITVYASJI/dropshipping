// Public: the browser asks for the signing key, then stores its subscription.
import { NextResponse } from 'next/server'
import type { IncomingMessage } from 'node:http'
import { keystoneContext } from '@/features/keystone/context'
import { getCartId } from '@/features/storefront/lib/data/cookies'
import { parseSubscription, vapidKeys } from '@/features/push'

export const dynamic = 'force-dynamic'
const seen = new Map<string, number>()
setInterval(() => seen.clear(), 60_000).unref?.()

export function GET() {
  return NextResponse.json({ key: vapidKeys()?.publicKey ?? null })
}

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0]!.trim() || 'local'
  seen.set(ip, (seen.get(ip) ?? 0) + 1)
  if (seen.get(ip)! > 10) return new NextResponse(null, { status: 429 })
  const input = await req.json().catch(() => null)
  const data = parseSubscription(input)
  if (!data) return new NextResponse(null, { status: 400 })
  const prisma = (keystoneContext.sudo() as any).prisma
  // Who and which checkout come from the signed cookies, never from the body
  const { session } = await keystoneContext.withRequest({ headers: { cookie: req.headers.get('cookie') || '' }, method: 'GET', url: '/' } as IncomingMessage)
  const cartId = input.checkout === true ? await getCartId() : undefined
  const row = { ...data, ...(session?.itemId ? { userId: session.itemId } : {}), ...(cartId ? { cartId } : {}) }
  await prisma.pushSubscription.upsert({ where: { endpoint: data.endpoint }, create: row, update: row })
  return new NextResponse(null, { status: 204 })
}
