// Tells the shop what visitors look at (Dashboard → Insights) and which Meta ad brought them (Dashboard → Ads).
// No personal data: a random browser id, ids of products and the ad's utm tags. With META_PIXEL_ID set it also feeds Meta's pixel.
let sid = ''
try {
  sid = localStorage.fk_sid || (localStorage.fk_sid = crypto.randomUUID())
} catch {
  /* private mode: events go without a browser id */
}

type Utm = { s: string; c: string; m: string; t: string; at: number }
const q = new URLSearchParams(location.search)
let utm: Utm | null = null
try {
  utm = JSON.parse(localStorage.fk_utm || 'null')
} catch {
  /* ignore */
}
const fromAd = !!(q.get('utm_source') || q.get('fbclid'))
if (fromAd) {
  // The latest ad click wins; Meta's own tags ({{campaign.name}}, {{ad.name}}, {{placement}}) arrive as utm_campaign, utm_content, utm_term
  utm = { s: q.get('utm_source') || 'facebook', c: q.get('utm_campaign') || '(no campaign)', m: q.get('utm_content') || '', t: q.get('utm_term') || '', at: Date.now() }
  try {
    localStorage.fk_utm = JSON.stringify(utm)
  } catch {
    /* ignore */
  }
}
if (utm && Date.now() - utm.at > 30 * 864e5) utm = null

const send = (body: Record<string, unknown>) => navigator.sendBeacon('/api/track', new Blob([JSON.stringify({ sid, u: utm, ...body })], { type: 'application/json' }))
if (fromAd) send({ t: 'visit' })

// shortcut: the pixel is skipped when the cookie banner is on (no consent flow for it yet), upgrade when a banner is used
const pixelId = document.querySelector<HTMLMetaElement>('meta[name=fk-pixel]')?.content
const w = window as any
if (pixelId && document.querySelector<HTMLMetaElement>('meta[name=shopnex-consent]')?.content === 'off') {
  if (!w.fbq) {
    const n: any = (w.fbq = (...a: unknown[]) => (n.callMethod ? n.callMethod(...a) : n.queue.push(a)))
    Object.assign(n, { queue: [], loaded: true, version: '2.0', push: n })
    const s = document.createElement('script')
    s.async = true
    s.src = 'https://connect.facebook.net/en_US/fbevents.js'
    document.head.appendChild(s)
  }
  w.fbq('init', pixelId)
  w.fbq('track', 'PageView')
}
const pixel = (event: string, data?: Record<string, unknown>) => w.fbq && pixelId && w.fbq('track', event, data)

const pdp = document.querySelector<HTMLElement>('[data-pid]')
if (pdp) {
  send({ t: 'view', p: pdp.dataset.pid })
  pixel('ViewContent', { content_ids: [pdp.dataset.pid], content_type: 'product' })
}
const search = document.querySelector<HTMLElement>('[data-track-search]')
if (search) {
  send({ t: 'search', q: search.dataset.trackSearch, n: Number(search.dataset.n) })
  pixel('Search', { search_string: search.dataset.trackSearch })
}
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-add-to-cart],[data-buy-now]')
  if (!b) return
  send({ t: 'cart', v: b.dataset.addToCart ?? b.dataset.buyNow })
  pixel('AddToCart', { content_ids: [document.querySelector<HTMLElement>('[data-pid]')?.dataset.pid], content_type: 'product' })
}, true) // capture: the cart script handles this click first and stops it from bubbling
