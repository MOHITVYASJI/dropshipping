// POST {"products":[{supplier, sku, title, price, mrp, stock, description, images[], tags[], category}]} with
// "Authorization: Bearer <SUPPLIER_PUSH_KEY>". Works from Zapier/Make/n8n or any supplier panel that can call a webhook.
import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'
import { parseItems, pushItems } from '@/features/supplier/push'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const key = process.env.SUPPLIER_PUSH_KEY ?? ''
  const got = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '')
  if (key.length < 16 || got.length !== key.length || !timingSafeEqual(Buffer.from(got), Buffer.from(key))) return NextResponse.json({ message: 'Not found' }, { status: 404 })
  const body = await req.json().catch(() => null)
  const { items, errors } = parseItems(body?.products)
  const result = await pushItems((keystoneContext.sudo() as any).prisma, items)
  return NextResponse.json({ ...result, errors })
}
