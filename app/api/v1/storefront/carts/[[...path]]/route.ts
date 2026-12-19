// Cart API for the Liquid theme scripts (ShopNex's `sdk/cart.ts` contract) on top of our cookie-authorised cart.
// The `:id` in the URL is ignored on purpose: our carts are authorised only by the signed HttpOnly cart cookie,
// so every call acts on the cart that cookie names and a guessed id can never reach another buyer's cart.
import { NextResponse } from 'next/server'
import { addToCart, deleteLineItem, retrieveCart, updateLineItem } from '@/features/storefront/lib/data/cart'
import { COUNTRY, toSdkCart } from '@/features/theme-engine/cart-map'

class Fail extends Error {
  constructor(message: string, readonly status = 400, readonly code = 'BAD_REQUEST') {
    super(message)
  }
}

const err = (e: unknown) => {
  const f = e instanceof Fail ? e : new Fail(e instanceof Error ? e.message : 'Cart request failed', 500, 'INTERNAL')
  return NextResponse.json({ message: f.message, code: f.code }, { status: f.status })
}

// A cross-site page must not be able to change the buyer's cart with their cookie
function sameOrigin(req: Request) {
  const origin = req.headers.get('origin')
  if (!origin) return req.headers.get('sec-fetch-site') !== 'cross-site'
  try {
    return new URL(origin).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))
  } catch {
    return false
  }
}

const current = async () => {
  const c = await retrieveCart()
  if (!c) throw new Fail('Cart not found', 404, 'NOT_FOUND')
  return toSdkCart(c)
}

async function addLines(lines: unknown) {
  if (!Array.isArray(lines) || !lines.length || lines.length > 20) throw new Fail('lines required')
  for (const l of lines) {
    const variantId = typeof l?.merchandiseId === 'string' ? l.merchandiseId : ''
    const quantity = Number(l?.quantity)
    if (!variantId || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new Fail('Invalid line')
    const e = await addToCart({ variantId, quantity, countryCode: COUNTRY })
    if (e) throw new Fail(e)
  }
}

export async function GET() {
  try {
    return NextResponse.json(await current())
  } catch (e) {
    return err(e)
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  try {
    if (!sameOrigin(req)) throw new Fail('Forbidden', 403, 'FORBIDDEN')
    const { path = [] } = await params
    if (path.length > 2 || (path[1] && path[1] !== 'lines')) throw new Fail('Not found', 404, 'NOT_FOUND')
    await addLines((await req.json().catch(() => null))?.lines)
    return NextResponse.json(await current())
  } catch (e) {
    return err(e)
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  try {
    if (!sameOrigin(req)) throw new Fail('Forbidden', 403, 'FORBIDDEN')
    const { path = [] } = await params
    if (path[1] !== 'lines') throw new Fail('Not found', 404, 'NOT_FOUND')
    const lines = (await req.json().catch(() => null))?.lines
    if (!Array.isArray(lines) || !lines.length || lines.length > 20) throw new Fail('lines required')
    for (const l of lines) {
      const quantity = Number(l?.quantity)
      if (typeof l?.id !== 'string' || !Number.isInteger(quantity) || quantity < 0 || quantity > 99) throw new Fail('Invalid line')
      const e = quantity === 0 ? await deleteLineItem(l.id) : await updateLineItem({ lineId: l.id, quantity })
      if (e) throw new Fail(e)
    }
    return NextResponse.json(await current())
  } catch (e) {
    return err(e)
  }
}

// shortcut: discount codes and order custom fields are not wired to the theme cart; the React checkout still has the code box
export const PUT = async () => err(new Fail('Not supported', 501, 'NOT_IMPLEMENTED'))
