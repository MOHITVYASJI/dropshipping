// The Play section's data and the markup of the pages the storefront builds itself (Play, Wishlist, Categories).
// The theme's CSS (assets/fk.css) styles them and its script (src/play.ts, src/wishlist.ts) wires the buttons.
import { openfrontClient } from '@/features/storefront/lib/config'
import { storefrontApi } from './api'
import type { Product } from './sdk'

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export type Embed = { kind: 'youtube' | 'instagram' | 'facebook' | 'video'; src: string; poster: string }

/** How a pasted video link is shown: the platform's own player in an iframe, or a plain <video> for a direct file. Null: unsupported. */
export function embedFor(link: string): Embed | null {
  let u: URL
  try {
    u = new URL(link)
  } catch {
    return null
  }
  if (u.protocol !== 'https:') return null
  const host = u.hostname.replace(/^(www|m)\./, '')
  if (host === 'youtu.be' || host === 'youtube.com') {
    const id = host === 'youtu.be' ? u.pathname.slice(1) : (u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1])
    if (!id || !/^[\w-]{6,20}$/.test(id)) return null
    return {
      kind: 'youtube',
      src: `https://www.youtube.com/embed/${id}?playsinline=1&rel=0&loop=1&playlist=${id}&controls=1`,
      poster: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    }
  }
  if (host === 'instagram.com') {
    const m = u.pathname.match(/^\/(?:[\w.]+\/)?(reel|reels|p|tv)\/([\w-]+)/)
    return m ? { kind: 'instagram', src: `https://www.instagram.com/${m[1] === 'reels' ? 'reel' : m[1]}/${m[2]}/embed`, poster: '' } : null
  }
  if (host === 'facebook.com' || host === 'fb.watch') {
    return { kind: 'facebook', src: `https://www.facebook.com/plugins/video.php?show_text=false&href=${encodeURIComponent(link)}`, poster: '' }
  }
  if (/\.(mp4|webm|mov)$/i.test(u.pathname)) return { kind: 'video', src: link, poster: '' }
  return null
}

export const compact = (n: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

export type Reel = {
  id: string
  title: string
  caption: string
  productUrl: string
  embed: Embed
  poster: string
  likes: number
  comments: number
  platforms: { name: string; count: number }[]
  url: string
}

let cache: { at: number; value: Promise<Reel[]> } | null = null
/** Visible reels, in the admin's order (cached 20 s); a reel whose link we can't play is skipped */
export function loadReels(): Promise<Reel[]> {
  if (cache && Date.now() - cache.at < 20_000) return cache.value
  const value = openfrontClient
    .request(
      `{ reels(take: 50, orderBy: [{ sortOrder: asc }, { createdAt: desc }]) { id title caption videoUrl thumbnail productUrl instagramLikes facebookLikes youtubeLikes likesCount commentsCount } }`,
    )
    .then((data: any) =>
      (data.reels as any[]).flatMap((r): Reel[] => {
        const embed = embedFor(r.videoUrl)
        if (!embed) return []
        return [
          {
            id: r.id,
            title: r.title,
            caption: r.caption ?? '',
            productUrl: r.productUrl ?? '',
            embed,
            poster: r.thumbnail || embed.poster,
            likes: r.likesCount ?? 0,
            comments: r.commentsCount ?? 0,
            platforms: [
              { name: 'Instagram', count: r.instagramLikes ?? 0 },
              { name: 'Facebook', count: r.facebookLikes ?? 0 },
              { name: 'YouTube', count: r.youtubeLikes ?? 0 },
            ].filter((p) => p.count > 0),
            url: `/play#r-${r.id}`,
          },
        ]
      }),
    )
    .catch(() => [] as Reel[]) // no Play tables yet or a hiccup: the theme just shows no reels
  cache = { at: Date.now(), value }
  return value
}

const icon = {
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.3C1.4 7.6 3.6 4.5 6.9 4.5c2 0 3.7 1.1 5.1 3 1.4-1.9 3.1-3 5.1-3 3.300 0 5.500 3.100 4.200 6.700-1.800 4.700-9.300 9.300-9.300 9.300z"/></svg>',
  comment: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7h16v-7M12 3v12M7 8l5-5 5 5"/></svg>',
  save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
}

/** Product a reel's link points at, when it is one of ours (/products/handle): for the Buy now card and the Save button */
async function productOf(link: string): Promise<Product | null> {
  const handle = link.match(/^(?:https?:\/\/[^/]+)?\/(?:[a-z]{2}\/)?products\/([^/?#]+)/)?.[1]
  return handle ? storefrontApi.products.getByHandle({ handle: decodeURIComponent(handle) }).catch(() => null) : null
}

export const priceOf = (p: Product) => {
  const m = p.priceRange.minVariantPrice
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: m.currencyCode }).format(m.amountMinor / 100)
}

const ownLink = (v: unknown) => (typeof v === 'string' && /^(\/(?!\/)|https:\/\/)/.test(v) ? v : '')

/** The clickable banner between "Replay" and the videos (Theme settings → Play page) */
export function playBanner(settings: Record<string, unknown>) {
  const src = ownLink(settings.play_banner)
  if (!src) return ''
  const media = /\.mp4$/.test(src) ? `<video src="${esc(src)}" autoplay muted loop playsinline></video>` : `<img src="${esc(src)}" alt="Offer">`
  const link = ownLink(settings.play_banner_link)
  return link ? `<a class="fk-play-banner" href="${esc(link)}">${media}</a>` : `<div class="fk-play-banner">${media}</div>`
}

/** One tile of "Videos for you"; tapping it opens the full-screen player at that reel */
function tile(r: Reel) {
  const cover = r.poster
    ? `<img src="${esc(r.poster)}" alt="" loading="lazy">`
    : r.embed.kind === 'video'
      ? `<video src="${esc(r.embed.src)}#t=0.5" preload="metadata" muted playsinline></video>`
      : ''
  return `<a class="fk-vcard" href="#r-${esc(r.id)}" data-tile="${esc(r.id)}">
  <span class="fk-vcover">${cover}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg></span>
  <span class="fk-vmeta"><b>${esc(r.title)}</b><i>♡ ${compact(r.likes)}</i></span>
</a>`
}

export async function playPage(settings: Record<string, unknown> = {}): Promise<{ title: string; html: string }> {
  const reels = await loadReels()
  const cards = await Promise.all(
    reels.map(async (r) => {
      const p = await productOf(r.productUrl)
      const chips = r.platforms.map((c) => `<span class="fk-chip fk-chip-${c.name.toLowerCase()}">${c.name} ${compact(c.count)}</span>`).join('')
      return `
<section class="fk-reel" id="r-${esc(r.id)}" data-reel="${esc(r.id)}" data-kind="${r.embed.kind}" data-src="${esc(r.embed.src)}" data-title="${esc(r.title)}">
  <div class="fk-reel-media" ${r.poster ? `style="background-image:url('${esc(r.poster)}')"` : ''}></div>
  <div class="fk-reel-rail">
    <button type="button" class="fk-act" data-like aria-label="Like">${icon.heart}<span data-like-count>${compact(r.likes)}</span></button>
    <button type="button" class="fk-act" data-comments aria-label="Comments">${icon.comment}<span data-comment-count>${compact(r.comments)}</span></button>
    ${p ? `<button type="button" class="fk-act" data-wish="${esc(p.id)}" aria-label="Save">${icon.save}<span>Save</span></button>` : ''}
    <button type="button" class="fk-act" data-share aria-label="Share">${icon.share}<span>Share</span></button>
  </div>
  <div class="fk-reel-info">
    ${chips ? `<div class="fk-chips">${chips}</div>` : ''}
    <h2>${esc(r.title)}</h2>
    ${r.caption ? `<p>${esc(r.caption)}</p>` : ''}
    ${
      r.productUrl
        ? `<a class="fk-buy" href="${esc(r.productUrl)}">${
            p
              ? `<div class="fk-buy-info">${p.featuredImage ? `<img src="${esc(p.featuredImage.url)}" alt="">` : ''}<span><b>${esc(p.title)}</b><i>${esc(priceOf(p))}</i></span></div>`
              : ''
          }<div class="fk-buy-btn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l1 13H5zM9 7a3 3 0 0 1 6 0"/></svg>Buy now</div></a>`
        : ''
    }
  </div>
</section>`
    }),
  )
  const html = cards.length
    ? `<div class="fk-feed">
<section class="fk-replay" data-replay hidden><h2 class="visually-hidden">Watch again</h2><div class="fk-hscroll" data-replay-list></div></section>
${playBanner(settings)}
<h1 class="fk-h">Videos</h1>
<div class="fk-vgrid">${reels.map(tile).join('')}</div>
</div>
<div class="fk-play" data-play hidden><button type="button" class="fk-close" data-play-close aria-label="Close videos">←</button>${cards.join('')}
<div class="fk-sheet" data-sheet hidden>
  <div class="fk-sheet-box" role="dialog" aria-label="Comments">
    <div class="fk-sheet-head"><b>Comments</b><button type="button" data-sheet-close aria-label="Close">×</button></div>
    <div class="fk-sheet-list" data-sheet-list></div>
    <form class="fk-sheet-form" data-sheet-form><input name="text" maxlength="500" placeholder="Add a comment" autocomplete="off" required><button>Post</button></form>
  </div>
</div></div>`
    : '<div class="fk-empty"><h1>Play</h1><p>No videos yet. Check back soon.</p><a class="btn btn-primary" href="/products">Shop products</a></div>'
  return { title: 'Play', html }
}

export async function wishlistPage() {
  return {
    title: 'Wishlist',
    html: `<section class="fk-block fk-wishlist" data-fk-wishlist><h1 class="fk-h">My wishlist</h1><div class="fk-grid2" data-fk-wishlist-list></div><p class="fk-note" data-fk-wishlist-note>Loading…</p></section>`,
  }
}

export async function categoriesPage() {
  const [{ nodes: collections }, { nodes: products }] = await Promise.all([
    storefrontApi.collections.list({ first: 100 }),
    storefrontApi.products.list({ first: 100 }),
  ])
  const tiles = collections.flatMap((c) => {
    const first = products.find((p) => p.collectionHandles.includes(c.handle))
    const img = c.image?.url ?? first?.featuredImage?.url
    return [`<a class="fk-tile" href="/collections/${esc(encodeURIComponent(c.handle))}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : '<span class="fk-tile-ph"></span>'}<span>${esc(c.title)}</span></a>`]
  })
  const all = products[0]?.featuredImage?.url
  tiles.unshift(`<a class="fk-tile" href="/products">${all ? `<img src="${esc(all)}" alt="">` : '<span class="fk-tile-ph"></span>'}<span>All products</span></a>`)
  return { title: 'Categories', html: `<section class="fk-block"><h1 class="fk-h">Categories</h1><div class="fk-tiles" style="--fk-cols:3">${tiles.join('')}</div></section>` }
}

export async function sellPage() {
  return { title: 'Sell on Bazzimar', html: '<section class="fk-block fk-sell" data-sell><p class="fk-note">Loading…</p></section>' }
}
