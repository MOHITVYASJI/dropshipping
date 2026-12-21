// The student-seller side of the store: apply, list a product, see orders to ship, mark shipped, see earnings.
// Signed-in customers only (the storefront's own session). Staff approve sellers and products in the dashboard.
import { randomBytes } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import { Readable } from 'node:stream'
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'
import { checkListing, earnings, handleFor } from '@/features/seller/rules'

export const dynamic = 'force-dynamic'
const bad = (message: string, status = 400) => NextResponse.json({ message }, { status })

const MAX_IMAGES = 4
const MAX_IMAGE_BYTES = 3 * 1024 * 1024
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_WAITING = 20
const MAX_PRODUCTS = 100

async function signedInUser(req: Request) {
  const context = await keystoneContext.withRequest({ headers: { cookie: req.headers.get('cookie') || '' }, method: req.method, url: '/api/seller' } as IncomingMessage)
  return (context.session?.itemId as string | undefined) ?? null
}

const sameOrigin = (req: Request) => {
  const origin = req.headers.get('origin')
  return !origin || new URL(origin).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))
}

export async function GET(req: Request) {
  const userId = await signedInUser(req)
  if (!userId) return bad('Sign in first', 401)
  const sudo = keystoneContext.sudo() as any
  const p = sudo.prisma
  const seller = await p.seller.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } })
  if (!seller) return NextResponse.json({ seller: null })
  if (seller.status !== 'approved') return NextResponse.json({ seller: pick(seller) })

  const products = await p.product.findMany({ where: { sellerId: seller.id }, orderBy: { createdAt: 'desc' }, take: MAX_PRODUCTS, select: { id: true, title: true, handle: true, status: true, createdAt: true } })
  const variants = await p.productVariant.findMany({ where: { productId: { in: products.map((x: any) => x.id) } }, select: { id: true, productId: true, inventoryQuantity: true } })
  const items = variants.length
    ? await p.orderLineItem.findMany({ where: { productVariantId: { in: variants.map((v: any) => v.id) } }, orderBy: { createdAt: 'desc' }, take: 300, select: { id: true, title: true, variantTitle: true, quantity: true, orderId: true, moneyAmountId: true, createdAt: true } })
    : []
  const [orders, moneys, shipments, payouts, collections] = await Promise.all([
    p.order.findMany({ where: { id: { in: items.map((i: any) => i.orderId).filter(Boolean) } }, select: { id: true, displayId: true, status: true, shippingAddressId: true } }),
    p.orderMoneyAmount.findMany({ where: { id: { in: items.map((i: any) => i.moneyAmountId).filter(Boolean) } }, select: { id: true, amount: true } }),
    p.sellerShipment.findMany({ where: { sellerId: seller.id } }),
    p.sellerPayout.findMany({ where: { sellerId: seller.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
    p.productCollection.findMany({ orderBy: { createdAt: 'asc' }, take: 100, select: { handle: true, title: true } }),
  ])
  const addresses = await p.address.findMany({ where: { id: { in: orders.map((o: any) => o.shippingAddressId).filter(Boolean) } } })
  const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]))
  const orderOf = byId<any>(orders)
  const moneyOf = byId<any>(moneys)
  const addressOf = byId<any>(addresses)
  const shipOf = new Map<string, any>(shipments.map((s: any) => [s.lineItemId, s]))
  const productStatus = new Map<string, any>(products.map((x: any) => [x.id, x]))
  const stock = new Map<string, number>()
  for (const v of variants) stock.set(v.productId, (stock.get(v.productId) ?? 0) + (v.inventoryQuantity ?? 0))

  const sales = items.map((i: any) => {
    const order = orderOf.get(i.orderId)
    const a = order && addressOf.get(order.shippingAddressId)
    return {
      id: i.id, title: i.title, variant: i.variantTitle, quantity: i.quantity, at: i.createdAt, order: order?.displayId ?? null, status: order?.status ?? 'pending',
      gross: (moneyOf.get(i.moneyAmountId)?.amount ?? 0) * i.quantity,
      // the buyer's address goes only to the seller of an item in a live order, to ship it
      shipTo: order && order.status !== 'canceled' && a ? { name: `${a.firstName} ${a.lastName}`.trim(), address: [a.address1, a.address2, a.city, a.province, a.postalCode].filter(Boolean).join(', '), phone: a.phone } : null,
      shipment: shipOf.has(i.id) ? { carrier: shipOf.get(i.id).carrier, tracking: shipOf.get(i.id).trackingNumber, at: shipOf.get(i.id).createdAt } : null,
    }
  })
  const live = sales.filter((s: any) => s.status !== 'canceled')
  return NextResponse.json({
    seller: pick(seller),
    products: products.map((x: any) => ({ id: x.id, title: x.title, handle: x.handle, status: x.status, stock: stock.get(x.id) ?? 0 })),
    sales,
    earnings: earnings(live.map((s: any) => s.gross), seller.commissionPercent, payouts.map((x: any) => x.amountRupees)),
    payouts: payouts.map((x: any) => ({ rupees: x.amountRupees, note: x.note, at: x.createdAt })),
    collections,
    // productStatus kept for the dashboard's "waiting for approval" count
    waiting: [...productStatus.values()].filter((x: any) => x.status === 'proposed').length,
  })
}

const pick = (s: any) => ({ id: s.id, name: s.displayName, status: s.status, commissionPercent: s.commissionPercent, upiId: s.upiId, phone: s.phone })

export async function POST(req: Request) {
  const userId = await signedInUser(req)
  if (!userId) return bad('Sign in first', 401)
  if (!sameOrigin(req)) return bad('Forbidden', 403)
  const sudo = keystoneContext.sudo() as any
  const p = sudo.prisma
  const seller = await p.seller.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } })

  const form = await req.formData().catch(() => null)
  if (!form) return bad('Bad request')
  const field = (k: string) => (typeof form.get(k) === 'string' ? (form.get(k) as string).trim() : '')
  const action = field('action')

  if (action === 'apply') {
    if (seller) return bad('You have already applied')
    const name = field('name')
    const phone = field('phone')
    const upi = field('upi')
    if (name.length < 2 || name.length > 60) return bad('Your shop name must be 2 to 60 letters')
    if (!/^[+\d][\d ]{8,14}$/.test(phone)) return bad('Enter a phone number we can reach you on')
    if (upi && !/^[\w.\-]{2,}@[\w]{2,}$/.test(upi)) return bad('The UPI id looks wrong, it should be like name@upi')
    await sudo.db.Seller.createOne({ data: { displayName: name, bio: field('bio').slice(0, 500), phone, upiId: upi, user: { connect: { id: userId } } } })
    return NextResponse.json({ ok: true })
  }

  if (!seller || seller.status !== 'approved') return bad('Your seller account is not approved yet', 403)

  if (action === 'product') {
    const listing = checkListing(Object.fromEntries(form.entries()))
    if ('error' in listing) return bad(listing.error)
    const files = form.getAll('images').filter((f): f is File => typeof f !== 'string' && f.size > 0)
    if (!files.length || files.length > MAX_IMAGES) return bad(`Add 1 to ${MAX_IMAGES} photos`)
    for (const f of files) {
      if (!IMAGE_TYPES.has(f.type)) return bad('Photos must be JPG, PNG or WebP')
      if (f.size > MAX_IMAGE_BYTES) return bad('Each photo must be under 3 MB')
    }
    const [waiting, total] = await Promise.all([p.product.count({ where: { sellerId: seller.id, status: 'proposed' } }), p.product.count({ where: { sellerId: seller.id } })])
    if (waiting >= MAX_WAITING) return bad('You have many products waiting for approval, please wait for them to be reviewed')
    if (total >= MAX_PRODUCTS) return bad('Product limit reached')
    const { value: v } = listing
    const region = (await sudo.query.Region.findMany({ where: { countries: { some: { iso2: { equals: (process.env.NEXT_PUBLIC_DEFAULT_REGION ?? 'in').toLowerCase() } } } }, take: 1, query: 'id currency { id }' }))[0]
    if (!region?.currency?.id) return bad('The store is not ready for new products', 503)
    const collection = v.collection ? await p.productCollection.findFirst({ where: { handle: v.collection }, select: { id: true } }) : null
    // The image field stores through Keystone's image API; the GraphQL Upload scalar can't be fed from a route handler.
    const stored = sudo.images('my_images')
    const imageIds: string[] = []
    for (const [order, f] of files.entries()) {
      const meta = await stored.getDataFromStream(Readable.from(Buffer.from(await f.arrayBuffer())), f.name || `photo-${order}`)
      const row = await p.productImage.create({ data: { image_id: meta.id, image_extension: meta.extension, image_filesize: meta.filesize, image_width: meta.width, image_height: meta.height, altText: v.title, order }, select: { id: true } })
      imageIds.push(row.id)
    }
    const product = await sudo.db.Product.createOne({
      data: {
        title: v.title,
        handle: handleFor(v.title, randomBytes(2).toString('hex')),
        status: 'proposed', // staff approve it: Dashboard → Products
        brand: seller.displayName,
        sellerName: seller.displayName,
        tagLabel: 'Handmade',
        seller: { connect: { id: seller.id } },
        description: v.description.split(/\n{2,}/).map((para) => ({ type: 'paragraph', children: [{ text: para.replace(/\n/g, ' ') }] })),
        productImages: { connect: imageIds.map((id) => ({ id })) },
        ...(collection && { productCollections: { connect: [{ id: collection.id }] } }),
        productVariants: {
          create: [{ title: 'Default', sku: `S-${randomBytes(3).toString('hex')}`, inventoryQuantity: v.stock, manageInventory: true, allowBackorder: false,
            prices: { create: [{ amount: v.price * 100, compareAmount: v.mrp ? v.mrp * 100 : null, region: { connect: { id: region.id } }, currency: { connect: { id: region.currency.id } } }] } }],
        },
      },
    })
    return NextResponse.json({ ok: true, id: product.id })
  }

  if (action === 'ship') {
    const lineItemId = field('lineItemId')
    const carrier = field('carrier').slice(0, 60)
    const tracking = field('tracking').slice(0, 80)
    if (!carrier || !tracking) return bad('Add the courier name and the tracking number')
    const item = await p.orderLineItem.findUnique({ where: { id: lineItemId }, select: { id: true, orderId: true, productVariantId: true } })
    const variant = item?.productVariantId && (await p.productVariant.findUnique({ where: { id: item.productVariantId }, select: { productId: true } }))
    const mine = variant && (await p.product.count({ where: { id: variant.productId, sellerId: seller.id } }))
    if (!mine) return bad('This order is not yours', 403)
    const order = await p.order.findUnique({ where: { id: item.orderId }, select: { status: true } })
    if (!order || order.status === 'canceled') return bad('This order was cancelled', 409)
    await p.sellerShipment.upsert({ where: { lineItemId }, update: { carrier, trackingNumber: tracking }, create: { lineItemId, carrier, trackingNumber: tracking, sellerId: seller.id } })
    return NextResponse.json({ ok: true })
  }

  return bad('Unknown action')
}
