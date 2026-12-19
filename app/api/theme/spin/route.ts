// The spin wheel: GET the slices to draw, POST to spin. The winner is drawn here, never in the browser, and a
// visitor gets one spin a day. shortcut: the limit is a signed cookie, so clearing cookies gives another spin; give
// each code a usage limit under Discounts, or move the limit to the signed-in customer.
import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'

const DAY = 24 * 3600_000
const sign = (ts: string) => createHmac('sha256', process.env.SESSION_SECRET ?? 'dev').update(`spin:${ts}`).digest('hex').slice(0, 24)

function lastSpin(req: Request): number {
  const [ts = '', sig = ''] = (req.headers.get('cookie')?.match(/(?:^|;\s*)fk_spin=([^;]+)/)?.[1] ?? '').split('.')
  const good = sig.length === 24 && timingSafeEqual(Buffer.from(sig), Buffer.from(sign(ts)))
  return good ? Number(ts) || 0 : 0
}

const slices = () =>
  keystoneContext.sudo().prisma.spinOffer.findMany({ where: { visible: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], take: 12 })

export async function GET(req: Request) {
  const offers = await slices()
  const next = lastSpin(req) + DAY
  return NextResponse.json({
    offers: offers.map((o: any) => ({ label: o.label, color: o.color })),
    nextAt: next > Date.now() ? next : 0,
  })
}

export async function POST(req: Request) {
  const origin = req.headers.get('origin')
  if (origin && new URL(origin).host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }
  const next = lastSpin(req) + DAY
  if (next > Date.now()) return NextResponse.json({ message: 'You have already spun today', nextAt: next }, { status: 429 })
  const offers = await slices()
  const total = offers.reduce((n: number, o: any) => n + Math.max(o.weight ?? 0, 0), 0)
  if (!offers.length || !total) return NextResponse.json({ message: 'No offers right now' }, { status: 404 })
  let roll = Math.random() * total
  let index = offers.findIndex((o: any) => (roll -= Math.max(o.weight ?? 0, 0)) < 0)
  if (index < 0) index = offers.length - 1
  const won = offers[index]
  const ts = String(Date.now())
  const res = NextResponse.json({ index, label: won.label, code: won.code || null, nextAt: Date.now() + DAY })
  res.cookies.set('fk_spin', `${ts}.${sign(ts)}`, { maxAge: 86400, path: '/', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' })
  return res
}
