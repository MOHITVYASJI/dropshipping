// "Still looking for these?" and "Suggested for you": the products a visitor looked at are kept in this browser only
// (localStorage, nothing is sent until the cards are fetched), newest first.
import { esc } from './gql'

const KEY = 'fk_viewed'
const read = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

const here = location.pathname.match(/^\/(?:[a-z]{2}\/)?products\/([^/?#]+)/)
if (here) {
  const handle = decodeURIComponent(here[1]!)
  try {
    localStorage.setItem(KEY, JSON.stringify([handle, ...read().filter((h) => h !== handle)].slice(0, 20)))
  } catch {
    /* private mode: no history, the sections just stay hidden or show their defaults */
  }
}

export type Card = { id: string; handle: string; title: string; brand: string; image: string; price: string; was: string; off: number; badge: string; rating: number; ratingCount: number; special: boolean }

export async function fetchCards(query: string): Promise<Card[]> {
  try {
    const res = await fetch('/api/theme/products?' + query)
    return res.ok ? (await res.json()).products : []
  } catch {
    return []
  }
}

// Same markup as snippets/product-card.liquid
export const cardHtml = (p: Card) => `
<article class="fk-card">
  <a href="/products/${encodeURIComponent(p.handle)}" class="fk-card-media">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy">` : ''}${p.badge ? `<span class="fk-tag">${esc(p.badge)}</span>` : ''}</a>
  <button type="button" class="fk-heart" data-wish="${esc(p.id)}" aria-label="Save to wishlist"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500s-7.500-4.600-9.300-9.300C1.400 7.600 3.600 4.500 6.900 4.500c2 0 3.700 1.100 5.100 3 1.400-1.900 3.100-3 5.100-3 3.300 0 5.500 3.100 4.200 6.700-1.800 4.700-9.300 9.300-9.300 9.300z"/></svg></button>
  <a href="/products/${encodeURIComponent(p.handle)}" class="fk-card-body">
    ${p.brand ? `<span class="fk-brand">${esc(p.brand)}</span>` : ''}
    <h3 class="fk-card-title">${esc(p.title)}</h3>
    ${p.ratingCount ? `<span class="fk-rate"><b>${p.rating} <i>★</i></b><small>(${p.ratingCount})</small></span>` : ''}
    <p class="fk-price"><b${p.special ? ' class="fk-special"' : ''}>${esc(p.price)}</b>${p.was ? `<s>${esc(p.was)}</s><span class="fk-off">${p.off}% off</span>` : ''}</p>
  </a>
</article>`

const history = read()
const handles = history.map(encodeURIComponent)
const viewed = document.querySelector<HTMLElement>('[data-fk-viewed]')
const suggested = document.querySelector<HTMLElement>('[data-fk-suggested]')

async function fill() {
  if (!handles.length) return
  if (viewed) {
    const cards = await fetchCards('handles=' + handles.slice(0, 10).join(','))
    if (cards.length) {
      viewed.querySelector('[data-fk-viewed-list]')!.innerHTML = cards.map(cardHtml).join('')
      viewed.hidden = false
    }
  }
  if (suggested) {
    const cards = await fetchCards(`similar=${handles.join(',')}&limit=${suggested.dataset.limit || 6}`)
    if (cards.length) suggested.querySelector('[data-fk-suggested-list]')!.innerHTML = cards.map(cardHtml).join('')
  }
  document.dispatchEvent(new Event('fk:render'))
}
fill()
