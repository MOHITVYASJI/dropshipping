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

export async function broadcast(prisma: any, message: { title: string; body: string; url: string }) {
  const keys = vapidKeys()
  if (!keys) throw new Error('SESSION_SECRET is missing')
  // Push services want a contact for the sender; the site address is enough
  setVapidDetails('https://bazzimar.com', keys.publicKey, keys.privateKey)
  const payload = JSON.stringify(message)
  let sent = 0, failed = 0
  // shortcut: at most 5000 subscribers, 50 at a time; move to a queue before that
  const all = await prisma.pushSubscription.findMany({ take: 5000 })
  for (let i = 0; i < all.length; i += 50) {
    await Promise.all(all.slice(i, i + 50).map(async (s: any) => {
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
