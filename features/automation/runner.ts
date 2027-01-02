// Finds the events automations wait for, queues them (AutomationRun) and runs the actions once they are due.
// Called every minute from instrumentation.ts and from /api/automations/tick. Safe to call often or from several
// replicas: an event is queued once (unique `dedupe`) and a run is claimed before it starts.
import { sendTelegram } from '../keystone/lib/telegram'
import { TRIGGERS, matches, render, safeWebhookUrl, whatsappNumber, type ActionInput, type Condition } from './engine'

type Rule = { id: string; name: string; trigger: string; triggerConfig: any; conditions: Condition[] | null; actions: ActionInput[] | null; delayMinutes: number | null; cursor: Date | null; createdAt: Date }
type Found = { entityId: string; key?: string; at: Date }

const MIN = 60_000
const IST = 5.5 * 3600_000
const storeUrl = () => (process.env.SMTP_STORE_LINK || process.env.NEXT_PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '')
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

// ── finding events ────────────────────────────────────────────────────────────

/** Events that happened after the rule's cursor (created/canceled/shipped…): [where, at-field] per trigger */
const BY_CURSOR: Record<string, (p: any, after: Date) => Promise<Found[]>> = {
  'order.placed': async (p, after) => (await p.order.findMany({ where: { createdAt: { gt: after } }, orderBy: { createdAt: 'asc' }, take: 100, select: { id: true, createdAt: true } })).map((o: any) => ({ entityId: o.id, at: o.createdAt })),
  'order.canceled': async (p, after) => (await p.order.findMany({ where: { canceledAt: { gt: after } }, orderBy: { canceledAt: 'asc' }, take: 100, select: { id: true, canceledAt: true } })).map((o: any) => ({ entityId: o.id, at: o.canceledAt })),
  'order.shipped': async (p, after) => (await p.fulfillment.findMany({ where: { createdAt: { gt: after }, canceledAt: null, orderId: { not: null } }, orderBy: { createdAt: 'asc' }, take: 100, select: { id: true, orderId: true, createdAt: true } })).map((f: any) => ({ entityId: f.orderId, key: f.id, at: f.createdAt })),
  'customer.signup': async (p, after) => (await p.user.findMany({ where: { createdAt: { gt: after }, hasAccount: true }, orderBy: { createdAt: 'asc' }, take: 100, select: { id: true, createdAt: true } })).map((u: any) => ({ entityId: u.id, at: u.createdAt })),
  'review.submitted': async (p, after) => (await p.productReview.findMany({ where: { createdAt: { gt: after } }, orderBy: { createdAt: 'asc' }, take: 100, select: { id: true, createdAt: true } })).map((r: any) => ({ entityId: r.id, at: r.createdAt })),
}

/** Situations that hold right now; each is queued once per key */
const BY_STATE: Record<string, (p: any, cfg: any, now: Date) => Promise<Found[]>> = {
  'cart.abandoned': async (p, cfg, now) => {
    const hours = Number(cfg.hours) || 10
    const carts = await p.cart.findMany({
      where: { orderId: null, email: { contains: '@' }, updatedAt: { lte: new Date(+now - hours * 60 * MIN), gte: new Date(+now - (hours + 48) * 60 * MIN) }, lineItems: { some: { quantity: { gt: 0 } } } },
      orderBy: { updatedAt: 'asc' }, take: 50, select: { id: true },
    })
    return carts.map((c: any) => ({ entityId: c.id, at: now }))
  },
  'stock.low': async (p, cfg, now) => {
    const threshold = cfg.threshold === undefined || cfg.threshold === '' ? 5 : Number(cfg.threshold)
    const variants = await p.productVariant.findMany({ where: { manageInventory: true, inventoryQuantity: { lte: threshold }, product: { status: 'published' } }, take: 100, select: { id: true, inventoryQuantity: true } })
    // Alerts again only when the quantity changes, so a variant stuck at 2 is not reported every minute
    return variants.map((v: any) => ({ entityId: v.id, key: `${v.id}:${v.inventoryQuantity}`, at: now }))
  },
  'schedule.daily': async (_p, cfg, now) => {
    const ist = new Date(+now + IST)
    const [h, m] = String(cfg.time || '09:00').split(':').map(Number)
    if (ist.getUTCHours() * 60 + ist.getUTCMinutes() < h! * 60 + m!) return []
    const date = ist.toISOString().slice(0, 10)
    return [{ entityId: date, at: now }]
  },
}

async function discover(sudo: any, rule: Rule, now: Date) {
  const p = sudo.prisma
  let found: Found[] = []
  if (BY_CURSOR[rule.trigger]) {
    const after = rule.cursor ?? rule.createdAt
    found = await BY_CURSOR[rule.trigger]!(p, after)
    if (found.length) await p.automation.update({ where: { id: rule.id }, data: { cursor: found.reduce((m, f) => (f.at > m ? f.at : m), after) } })
  } else if (BY_STATE[rule.trigger]) {
    found = await BY_STATE[rule.trigger]!(p, rule.triggerConfig ?? {}, now)
  }
  if (!found.length) return
  const delay = (rule.delayMinutes ?? 0) * MIN
  await p.automationRun.createMany({
    skipDuplicates: true,
    data: found.map((f) => ({ automationId: rule.id, dedupe: `${rule.id}:${f.key ?? f.entityId}`, entityId: f.entityId, runAt: new Date(+f.at + delay) })),
  })
}

// ── what a run knows about its event ─────────────────────────────────────────

const money = (s: unknown) => Number(String(s ?? '').replace(/[^0-9.]/g, '')) || 0

export async function buildPayload(sudo: any, trigger: string, entityId: string): Promise<Record<string, any> | null> {
  const p = sudo.prisma
  const store = { name: (await p.store.findFirst({ select: { name: true } }))?.name || 'Our store', url: storeUrl() }
  const productInfo = (prod: any) => ({ id: prod?.id, title: prod?.title ?? '', handle: prod?.handle ?? '', url: prod ? `${store.url}/products/${prod.handle}` : '' })

  if (trigger.startsWith('order.')) {
    const o = await sudo.query.Order.findOne({
      where: { id: entityId },
      query: 'displayId total status email shippingAddress { firstName lastName phone city postalCode address1 } lineItems { title variantTitle quantity } payments { capturedAt }',
    })
    if (!o) return null
    const a = o.shippingAddress || {}
    return {
      store,
      order: {
        id: entityId, number: o.displayId, total: o.total, totalNumber: money(o.total), status: o.status,
        items: (o.lineItems || []).map((l: any) => `${l.quantity} x ${l.title}${l.variantTitle && l.variantTitle !== 'Default' ? ` (${l.variantTitle})` : ''}`).join(', '),
        payment: (o.payments || []).some((x: any) => x.capturedAt) ? 'Paid online' : 'Cash on delivery or unpaid',
      },
      customer: { name: `${a.firstName || ''} ${a.lastName || ''}`.trim(), firstName: a.firstName || '', email: o.email || '', phone: a.phone || '', city: a.city || '', address: [a.address1, a.city, a.postalCode].filter(Boolean).join(', ') },
    }
  }
  if (trigger === 'customer.signup') {
    const u = await p.user.findUnique({ where: { id: entityId }, select: { name: true, email: true, phone: true } })
    return u && { store, customer: { name: u.name, firstName: (u.name || '').split(' ')[0], email: u.email, phone: u.phone } }
  }
  if (trigger === 'cart.abandoned') {
    const c = await p.cart.findUnique({ where: { id: entityId }, select: { id: true, email: true, orderId: true, region: { select: { countries: { select: { iso2: true }, take: 1 } } }, lineItems: { where: { quantity: { gt: 0 } }, select: { quantity: true, productVariant: { select: { product: { select: { title: true } } } } } } } })
    if (!c || c.orderId) return null // ordered in the meantime
    const { createCartProof } = await import('../keystone/security/token-crypto')
    const proof = createCartProof(c.id, { expiresAt: Math.floor(Date.now() / 1000) + 7 * 86400 })
    const country = (c.region?.countries?.[0]?.iso2 || 'in').toLowerCase()
    return {
      store, cart: { email: c.email, items: c.lineItems.map((l: any) => `${l.quantity} x ${l.productVariant?.product?.title ?? 'Item'}`).join(', '), resumeUrl: `${store.url}/api/cart-recover?c=${country}&p=${encodeURIComponent(proof)}` },
      customer: { email: c.email },
    }
  }
  if (trigger === 'stock.low') {
    const v = await p.productVariant.findUnique({ where: { id: entityId }, select: { id: true, title: true, sku: true, inventoryQuantity: true, product: { select: { id: true, title: true, handle: true } } } })
    return v && { store, product: productInfo(v.product), variant: { id: v.id, title: v.title, sku: v.sku, quantity: v.inventoryQuantity } }
  }
  if (trigger === 'review.submitted') {
    const r = await p.productReview.findUnique({ where: { id: entityId }, select: { id: true, rating: true, title: true, comment: true, authorName: true, product: { select: { id: true, title: true, handle: true } } } })
    return r && { store, review: { id: r.id, rating: r.rating, title: r.title, comment: r.comment, author: r.authorName }, product: productInfo(r.product) }
  }
  if (trigger === 'schedule.daily') {
    const d = new Date(`${entityId}T00:00:00Z`)
    return { store, date: entityId, weekday: d.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }), time: new Date(Date.now() + IST).toISOString().slice(11, 16) }
  }
  return null
}

export const SAMPLE: Record<string, Record<string, any>> = {
  order: { store: { name: 'Bazzimar', url: storeUrl() || 'https://example.com' }, order: { id: 'sample', number: 1001, total: '₹1,299.00', totalNumber: 1299, status: 'pending', items: '1 x Black T-Shirt (M)', payment: 'Cash on delivery or unpaid' }, customer: { name: 'Asha Verma', firstName: 'Asha', email: 'asha@example.com', phone: '9876543210', city: 'Indore', address: '12 MG Road, Indore, 452001' } },
}
export function samplePayload(trigger: string) {
  const base = SAMPLE.order!
  if (trigger.startsWith('order.')) return base
  const store = base.store
  const cust = base.customer
  if (trigger === 'customer.signup') return { store, customer: cust }
  if (trigger === 'cart.abandoned') return { store, cart: { email: cust.email, items: '2 x Black T-Shirt', resumeUrl: `${store.url}/cart` }, customer: { email: cust.email } }
  if (trigger === 'stock.low') return { store, product: { id: 'sample', title: 'Black T-Shirt', handle: 'black-t-shirt', url: `${store.url}/products/black-t-shirt` }, variant: { id: 'sample', title: 'M', sku: 'TS-M', quantity: 2 } }
  if (trigger === 'review.submitted') return { store, review: { id: 'sample', rating: 5, title: 'Great', comment: 'Loved it', author: 'Asha' }, product: { id: 'sample', title: 'Black T-Shirt', handle: 'black-t-shirt', url: `${store.url}/products/black-t-shirt` } }
  return { store, date: new Date().toISOString().slice(0, 10), weekday: 'Monday', time: '09:00' }
}

// ── actions ──────────────────────────────────────────────────────────────────

/** Runs one action and says what it did. `dry`: a test run, so nothing is changed and mail meant for customers goes to the owner */
async function act(sudo: any, a: ActionInput, payload: any, dry: boolean): Promise<string> {
  const r = (t: string) => render(t, payload)
  const p = sudo.prisma
  switch (a.type) {
    case 'telegram':
      if (!process.env.TELEGRAM_BOT_TOKEN) throw new Error('Telegram is not set up (TELEGRAM_BOT_TOKEN)')
      await sendTelegram((dry ? '[TEST] ' : '') + r(a.text))
      return 'Telegram sent'
    case 'email': {
      if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) throw new Error('Email is not set up yet (SMTP settings)')
      const owner = process.env.ALERT_EMAIL || process.env.SMTP_FROM!
      let to = a.to === 'customer' ? String(payload.customer?.email || payload.cart?.email || '') : a.to === 'admin' ? owner : r(a.to)
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new Error('No valid email address to send to')
      if (dry) to = owner
      const body = r(a.body)
      const { sendStoreEmail } = await import('../keystone/lib/mail')
      await sendStoreEmail({ to, subject: (dry ? '[TEST] ' : '') + r(a.subject), text: body, html: `<div style="font:15px/1.5 system-ui,sans-serif">${esc(body).replace(/\n/g, '<br>')}</div>` })
      return `Email sent to ${to}`
    }
    case 'whatsapp': {
      // WhatsApp has no free way to send on the shop's behalf, so the owner gets a ready link: one tap opens the chat with the message filled in
      const raw = a.to === 'customer' ? String(payload.customer?.phone || '') : r(a.to)
      const number = whatsappNumber(raw)
      if (number.length < 11) throw new Error('No valid phone number for WhatsApp')
      const link = `https://wa.me/${number}?text=${encodeURIComponent(r(a.text))}`
      if (process.env.TELEGRAM_BOT_TOKEN) await sendTelegram(`${dry ? '[TEST] ' : ''}Tap to send on WhatsApp to ${payload.customer?.name || number}:\n${link}`)
      return `WhatsApp link ready: ${link}`
    }
    case 'webhook': {
      const url = safeWebhookUrl(r(a.url))
      const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ test: dry, sentAt: new Date().toISOString(), ...payload }), signal: AbortSignal.timeout(10_000), redirect: 'error' })
      if (!res.ok) throw new Error(`Webhook answered ${res.status}`)
      return `Webhook ${url.hostname} answered ${res.status}`
    }
    case 'product_hide':
    case 'product_badge': {
      const id = payload.product?.id
      if (!id) throw new Error('This trigger has no product')
      if (dry) return `Would ${a.type === 'product_hide' ? 'hide' : 'tag'} "${payload.product.title}"`
      await p.product.update({ where: { id }, data: a.type === 'product_hide' ? { status: 'draft' } : { tagLabel: a.label } })
      return a.type === 'product_hide' ? `Hid "${payload.product.title}"` : `Tagged "${payload.product.title}" ${a.label || '(removed tag)'}`
    }
    case 'review_approve': {
      const id = payload.review?.id
      if (!id) throw new Error('This trigger has no review')
      if (dry) return 'Would approve the review'
      await p.productReview.update({ where: { id }, data: { status: 'approved' } })
      return 'Review approved'
    }
    case 'theme_setting': {
      if (dry) return `Would set theme setting ${a.key} to "${r(a.value)}"`
      const [row] = await sudo.db.OnlineStore.findMany({ take: 1 })
      if (!row) throw new Error('The online store is not set up')
      const { findTheme } = await import('../theme-engine/runtime/theme')
      const field = findTheme(row.themeId)?.definition.settings.find((f: any) => f.id === a.key)
      if (!field) throw new Error(`The theme has no setting "${a.key}"`)
      const raw = r(a.value)
      const value = field.type === 'checkbox' ? raw === 'true' : field.type === 'range' ? Number(raw) : raw
      const set = (doc: any) => (doc ? { ...doc, settings: { ...doc.settings, [a.key]: value } } : doc)
      await sudo.db.OnlineStore.updateOne({ where: { id: row.id }, data: { document: set(row.document), ...(row.draftDocument ? { draftDocument: set(row.draftDocument) } : {}) } })
      return `Theme setting ${a.key} set to ${raw}`
    }
  }
}

export async function runActions(sudo: any, actions: ActionInput[], payload: any, dry = false) {
  const log: string[] = []
  let failed = false
  for (const a of actions) {
    try { log.push('✓ ' + (await act(sudo, a, payload, dry))) } catch (e) { failed = true; log.push(`✗ ${a.type}: ${(e as Error).message}`) }
  }
  return { log, failed }
}

// ── the loop ─────────────────────────────────────────────────────────────────

let busy = false
export async function tick(sudo: any, now = new Date()) {
  if (busy) return
  busy = true
  try {
    const p = sudo.prisma
    const rules: Rule[] = await p.automation.findMany({ where: { enabled: true } })
    for (const rule of rules) {
      if (!(rule.trigger in TRIGGERS)) continue
      try { await discover(sudo, rule, now) } catch (e) { console.error('[automation] discover failed', rule.trigger, (e as Error).message) }
    }
    // A run that was claimed but never finished (the server restarted mid-way) is not retried: it may already have sent something
    await p.automationRun.updateMany({ where: { status: 'running', updatedAt: { lt: new Date(+now - 10 * MIN) } }, data: { status: 'failed', detail: 'Interrupted by a restart' } })
    const due = await p.automationRun.findMany({ where: { status: 'pending', runAt: { lte: now }, automationId: { in: rules.map((r) => r.id) } }, orderBy: { runAt: 'asc' }, take: 20 })
    for (const run of due) {
      const claim = await p.automationRun.updateMany({ where: { id: run.id, status: 'pending' }, data: { status: 'running' } })
      if (claim.count !== 1) continue
      const rule = rules.find((r) => r.id === run.automationId)!
      let status = 'done', detail = ''
      try {
        const payload = await buildPayload(sudo, rule.trigger, run.entityId)
        if (!payload) { status = 'skipped'; detail = 'The order, cart or item no longer applies' }
        else if (!matches((rule.conditions as Condition[]) ?? [], payload)) { status = 'skipped'; detail = 'Conditions not met' }
        else {
          const { log, failed } = await runActions(sudo, (rule.actions as ActionInput[]) ?? [], payload)
          status = failed ? 'failed' : 'done'; detail = log.join('\n')
        }
      } catch (e) { status = 'failed'; detail = (e as Error).message }
      await p.automationRun.update({ where: { id: run.id }, data: { status, detail: detail.slice(0, 4000) } })
      if (status !== 'skipped') await p.automation.update({ where: { id: rule.id }, data: { runCount: { increment: 1 }, lastRunAt: new Date() } })
    }
    if (now.getUTCMinutes() === 0) await p.automationRun.deleteMany({ where: { createdAt: { lt: new Date(+now - 30 * 86400_000) }, status: { not: 'pending' } } })
  } finally {
    busy = false
  }
}
