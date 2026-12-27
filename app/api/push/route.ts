// Public: the browser asks for the signing key, then stores its subscription.
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'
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
  const data = parseSubscription(await req.json().catch(() => null))
  if (!data) return new NextResponse(null, { status: 400 })
  const prisma = (keystoneContext.sudo() as any).prisma
  await prisma.pushSubscription.upsert({ where: { endpoint: data.endpoint }, create: data, update: data })
  return new NextResponse(null, { status: 204 })
}
