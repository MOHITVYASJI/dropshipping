// Web push: the signing key, which endpoints are accepted, and sending to every subscriber.
import { createECDH, createHmac } from 'node:crypto'
import { sendNotification, setVapidDetails } from 'web-push'

// shortcut: the VAPID key is derived from SESSION_SECRET, so there is no extra secret to set; changing that
// secret makes browsers subscribe again on their next visit.
export function vapidKeys(secret = process.env.SESSION_SECRET ?? '') {
  if (secret.length < 16) return null
  const ecdh = createECDH('prime256v1')
  const privateKey = createHmac('sha256', secret).update('bazzimar-vapid').digest()
  ecdh.setPrivateKey(privateKey)
  return { publicKey: ecdh.getPublicKey().toString('base64url'), privateKey: privateKey.toString('base64url') }
}

// The server POSTs to whatever endpoint a browser sends, so only real push services are allowed
const HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/]

export function parseSubscription(input: any) {
  const { endpoint, keys } = input ?? {}
  const ok = (v: unknown) => typeof v === 'string' && /^[A-Za-z0-9_+/=-]{10,200}$/.test(v)
  if (typeof endpoint !== 'string' || endpoint.length > 600 || !ok(keys?.p256dh) || !ok(keys?.auth)) return null
  try {
    const u = new URL(endpoint)
    if (u.protocol !== 'https:' || u.port || u.username || !HOSTS.some((h) => h.test(u.hostname))) return null
  } catch { return null }
  return { endpoint, p256dh: keys.p256dh as string, auth: keys.auth as string }
}

type Message = { title: string; body: string; url: string }

async function deliver(prisma: any, subs: any[], message: Message) {
  const keys = vapidKeys()
  if (!keys) throw new Error('SESSION_SECRET is missing')
  // Push services want a contact for the sender; the site address is enough
  setVapidDetails('https://bazzimar.com', keys.publicKey, keys.privateKey)
  const payload = JSON.stringify(message)
  let sent = 0, failed = 0
  for (let i = 0; i < subs.length; i += 50) {
    await Promise.all(subs.slice(i, i + 50).map(async (s: any) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, timeout: 10_000 })
        sent++
      } catch (e: any) {
        failed++
        // 404/410: the browser unsubscribed
        if (e?.statusCode === 404 || e?.statusCode === 410) await prisma.pushSubscription.deleteMany({ where: { id: s.id } })
      }
    }))
  }
  return { sent, failed }
}

export async function broadcast(prisma: any, message: Message) {
  // shortcut: at most 5000 subscribers, 50 at a time; move to a queue before that
  return deliver(prisma, await prisma.pushSubscription.findMany({ take: 5000 }), message)
}

/** "Rate your purchase", to the buyer's own browsers; opens the reviews of the first product in the order */
export async function notifyDelivered(prisma: any, orderId: string, send = deliver) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      displayId: true, userId: true,
      cart: { select: { id: true, userId: true } },
      lineItems: { take: 1, select: { productVariant: { select: { product: { select: { title: true, handle: true } } } } } },
    },
  })
  const product = order?.lineItems[0]?.productVariant?.product
  // Guest orders carry no user; the checkout's guest session is on the cart
  const owners = [order?.userId, order?.cart?.userId].filter(Boolean)
  const where = [...(owners.length ? [{ userId: { in: owners } }] : []), ...(order?.cart ? [{ cartId: order.cart.id }] : [])]
  if (!product || !where.length) return { sent: 0, failed: 0 }
  const subs = await prisma.pushSubscription.findMany({ where: { OR: where }, take: 10 })
  return send(prisma, subs, { title: `Order #${order.displayId} delivered`, body: `How is your ${product.title.slice(0, 80)}? Tap to rate it.`, url: `/products/${product.handle}#reviews` })
}

/** One reminder per checkout that has sat unfinished for 30 minutes (and less than a day) */
export async function nudgeCheckouts(prisma: any, now = new Date(), send = deliver) {
  const waiting = await prisma.pushSubscription.findMany({ where: { cartId: { not: '' } }, orderBy: { updatedAt: 'desc' }, take: 200 })
  const due = waiting.filter((s: any) => s.cartId !== s.nudgedCartId)
  if (!due.length) return 0
  const carts = await prisma.cart.findMany({
    where: {
      id: { in: due.map((s: any) => s.cartId) }, orderId: null, lineItems: { some: { quantity: { gt: 0 } } },
      updatedAt: { lte: new Date(+now - 30 * 60_000), gte: new Date(+now - 24 * 3600_000) },
    },
    select: { id: true, region: { select: { countries: { select: { iso2: true }, take: 1 } } } },
  })
  let nudged = 0
  for (const cart of carts) {
    for (const s of due.filter((d: any) => d.cartId === cart.id)) {
      // Claim first, so two passes never send the same reminder
      const claim = await prisma.pushSubscription.updateMany({ where: { id: s.id, nudgedCartId: { not: cart.id } }, data: { nudgedCartId: cart.id } })
      if (claim.count !== 1) continue
      const country = (cart.region?.countries?.[0]?.iso2 || 'in').toLowerCase()
      await send(prisma, [s], { title: 'Your order is waiting', body: 'Your items are still in the cart. Tap to finish your order.', url: `/${country}/checkout` })
      nudged++
    }
  }
  return nudged
}
