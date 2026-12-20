// The pure part of automations: what triggers and actions exist, checking a rule the dashboard sends, filling
// {{templates}} and testing conditions. The runner (./runner.ts) does the database work.
import { z } from 'zod/v4'

const STORE = ['store.name', 'store.url']
const ORDER = ['order.number', 'order.total', 'order.totalNumber', 'order.status', 'order.items', 'order.payment', 'customer.name', 'customer.firstName', 'customer.email', 'customer.phone', 'customer.city', 'customer.address', ...STORE]

export type TriggerInfo = { label: string; group: string; vars: string[]; config?: { id: 'hours' | 'threshold' | 'time'; label: string; default: string | number }[] }

export const TRIGGERS: Record<string, TriggerInfo> = {
  'order.placed': { label: 'A new order is placed', group: 'Orders', vars: ORDER },
  'order.shipped': { label: 'An order is shipped (a fulfillment is created)', group: 'Orders', vars: ORDER },
  'order.canceled': { label: 'An order is canceled', group: 'Orders', vars: ORDER },
  'customer.signup': { label: 'A customer creates an account', group: 'Customers', vars: ['customer.name', 'customer.email', 'customer.phone', ...STORE] },
  'cart.abandoned': {
    label: 'A cart is left without ordering', group: 'Customers',
    vars: ['cart.email', 'cart.items', 'cart.resumeUrl', 'customer.email', ...STORE],
    config: [{ id: 'hours', label: 'Hours of inactivity', default: 10 }],
  },
  'stock.low': {
    label: 'A product variant runs low on stock', group: 'Stock',
    vars: ['product.title', 'product.handle', 'product.url', 'variant.title', 'variant.sku', 'variant.quantity', ...STORE],
    config: [{ id: 'threshold', label: 'Stock at or below', default: 5 }],
  },
  'review.submitted': { label: 'A customer submits a review', group: 'Reviews', vars: ['review.rating', 'review.title', 'review.comment', 'review.author', 'product.title', 'product.url', ...STORE] },
  'schedule.daily': {
    label: 'Every day at a time (India time)', group: 'Schedule', vars: ['date', 'weekday', 'time', ...STORE],
    config: [{ id: 'time', label: 'Time (HH:MM)', default: '09:00' }],
  },
}

const text = (max: number) => z.string().trim().max(max)
const Action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('telegram'), text: text(2000).min(1) }),
  z.object({ type: z.literal('email'), to: text(200).min(1), subject: text(200).min(1), body: text(5000).min(1) }),
  z.object({ type: z.literal('whatsapp'), to: text(40).min(1), text: text(1000).min(1) }),
  z.object({ type: z.literal('webhook'), url: text(500).min(1) }),
  z.object({ type: z.literal('product_hide') }),
  z.object({ type: z.literal('product_badge'), label: text(30) }),
  z.object({ type: z.literal('review_approve') }),
  z.object({ type: z.literal('theme_setting'), key: z.string().regex(/^[a-z][a-z0-9_]{0,63}$/), value: text(2000) }),
])
export type ActionInput = z.infer<typeof Action>

export const OPS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains', 'not_contains'] as const
const Condition = z.object({ field: z.string().regex(/^[A-Za-z][\w.]{0,60}$/), op: z.enum(OPS), value: text(200) })
export type Condition = z.infer<typeof Condition>

const Rule = z.object({
  name: text(80).min(1),
  trigger: z.string().refine((t) => t in TRIGGERS, 'Unknown trigger'),
  triggerConfig: z.record(z.string(), z.union([z.string().max(10), z.number()])).default({}),
  conditions: z.array(Condition).max(10).default([]),
  actions: z.array(Action).min(1, 'Add at least one action').max(8),
  delayMinutes: z.number().int().min(0).max(30 * 24 * 60).default(0),
})
export type RuleInput = z.infer<typeof Rule>

export function checkRule(input: unknown): { ok: true; rule: RuleInput } | { ok: false; error: string } {
  const parsed = Rule.safeParse(input)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!
    return { ok: false, error: `${issue.path.join('.') || 'rule'}: ${issue.message}` }
  }
  const rule = parsed.data
  const cfg = rule.triggerConfig
  if ('hours' in cfg && !(Number(cfg.hours) >= 1 && Number(cfg.hours) <= 48)) return { ok: false, error: 'Hours must be between 1 and 48' }
  if ('threshold' in cfg && !(Number(cfg.threshold) >= 0 && Number(cfg.threshold) <= 100000)) return { ok: false, error: 'Stock level must be 0 or more' }
  if ('time' in cfg && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(cfg.time))) return { ok: false, error: 'Time must look like 09:30' }
  return { ok: true, rule }
}

const get = (payload: unknown, path: string) => path.split('.').reduce<any>((o, k) => (o && typeof o === 'object' ? o[k] : undefined), payload)

/** Replaces {{order.number}}-style placeholders; unknown ones become empty */
export const render = (template: string, payload: unknown) =>
  template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, path) => {
    const v = get(payload, path)
    return v == null || typeof v === 'object' ? '' : String(v)
  })

/** Every condition must hold (AND). Numbers compare as numbers when both sides are numeric */
export function matches(conditions: Condition[], payload: unknown): boolean {
  return conditions.every(({ field, op, value }) => {
    const raw = get(payload, field)
    const a = raw == null ? '' : String(raw), b = value
    const na = Number(a), nb = Number(b)
    const numeric = a.trim() !== '' && b.trim() !== '' && !Number.isNaN(na) && !Number.isNaN(nb)
    switch (op) {
      case 'eq': return numeric ? na === nb : a.toLowerCase() === b.toLowerCase()
      case 'neq': return numeric ? na !== nb : a.toLowerCase() !== b.toLowerCase()
      case 'gt': return numeric && na > nb
      case 'gte': return numeric && na >= nb
      case 'lt': return numeric && na < nb
      case 'lte': return numeric && na <= nb
      case 'contains': return a.toLowerCase().includes(b.toLowerCase())
      case 'not_contains': return !a.toLowerCase().includes(b.toLowerCase())
    }
  })
}

/** A web address an automation may call: https, and not the server's own network */
export function safeWebhookUrl(value: string): URL {
  const url = new URL(value)
  const host = url.hostname.toLowerCase()
  const priv = /^(localhost|.*\.local|.*\.internal)$/.test(host) || host === '::1' || host.startsWith('[') ||
    /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(host)
  // shortcut: a hostname that resolves to a private address is not caught; add a DNS check if untrusted staff get access
  if (url.protocol !== 'https:' || priv || url.username || url.password) throw new Error('Webhook URL must be a public https address')
  return url
}

/** Indian mobile numbers as wa.me wants them: digits with the country code */
export function whatsappNumber(raw: string): string {
  const d = raw.replace(/\D/g, '')
  if (d.length === 10) return '91' + d
  if (d.length === 11 && d.startsWith('0')) return '91' + d.slice(1)
  return d
}
