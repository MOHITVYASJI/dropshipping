// Public: the home page chat sends the customer's last few questions and gets an answer with product cards.
import { NextResponse } from 'next/server'
import { answer, askModel } from '@/features/assistant'
import { storefrontApi } from '@/features/theme-engine/api'
import { card } from '@/features/theme-engine/card'

export const dynamic = 'force-dynamic'
const seen = new Map<string, number>()
setInterval(() => seen.clear(), 60_000).unref?.()

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0]!.trim() || 'local'
  seen.set(ip, (seen.get(ip) ?? 0) + 1)
  if (seen.get(ip)! > 12) return new NextResponse(null, { status: 429 })
  const body = await req.json().catch(() => null)
  const messages: string[] = (Array.isArray(body?.messages) ? body.messages : []).filter((m: unknown) => typeof m === 'string' && m.trim()).slice(-5).map((m: string) => m.slice(0, 300))
  if (!messages.length) return new NextResponse(null, { status: 400 })
  const { nodes } = await storefrontApi.products.list({ first: 300 })
  const out = (await askModel(nodes, messages)) ?? answer(nodes, messages)
  return NextResponse.json({ reply: out.reply, products: out.products.map(card) })
}
