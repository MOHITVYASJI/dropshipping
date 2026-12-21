// Tells the shop what visitors look at (Dashboard → Insights): product views, add-to-cart clicks, searches.
// No personal data: a random browser id and ids of products.
let sid = ''
try {
  sid = localStorage.fk_sid || (localStorage.fk_sid = crypto.randomUUID())
} catch {
  /* private mode: events go without a browser id */
}
const send = (body: Record<string, unknown>) => navigator.sendBeacon('/api/track', new Blob([JSON.stringify({ sid, ...body })], { type: 'application/json' }))

const pdp = document.querySelector<HTMLElement>('[data-pid]')
if (pdp) send({ t: 'view', p: pdp.dataset.pid })
const search = document.querySelector<HTMLElement>('[data-track-search]')
if (search) send({ t: 'search', q: search.dataset.trackSearch, n: Number(search.dataset.n) })
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-add-to-cart],[data-buy-now]')
  if (b) send({ t: 'cart', v: b.dataset.addToCart ?? b.dataset.buyNow })
})
