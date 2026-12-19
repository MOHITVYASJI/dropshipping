// The heart buttons (data-wish="{product id}") on product tiles, the product page and Play, and the Wishlist page.
// Saving needs a signed-in buyer; a visitor who isn't signed in is sent to the account page.
import { gql, signIn } from './gql'
import { cardHtml, fetchCards } from './personalize'

export type PlayState = { signedIn: boolean; liked: string[]; wishlist: { id: string; handle: string }[] }
let state: Promise<PlayState> | null = null
export const getState = () =>
  (state ??= gql<{ myPlayState: PlayState }>('query($r:[ID!]){myPlayState(reelIds:$r)}', {
    r: [...document.querySelectorAll<HTMLElement>('[data-reel]')].map((e) => e.dataset.reel!),
  })
    .then((d) => d.myPlayState)
    .catch(() => ({ signedIn: false, liked: [], wishlist: [] })))

const setAll = (id: string, on: boolean) =>
  document.querySelectorAll<HTMLElement>(`[data-wish="${CSS.escape(id)}"]`).forEach((b) => b.classList.toggle('is-on', on))

async function mark() {
  const s = await getState()
  for (const w of s.wishlist) setAll(w.id, true)
}
mark()
document.addEventListener('fk:render', mark)

document.addEventListener('click', async (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-wish]')
  if (!b) return
  e.preventDefault()
  const s = await getState()
  if (!s.signedIn) return signIn()
  const id = b.dataset.wish!
  const was = b.classList.contains('is-on')
  setAll(id, !was)
  try {
    const { toggleWishlist } = await gql<{ toggleWishlist: boolean }>('mutation($p:ID!){toggleWishlist(productId:$p)}', { p: id })
    setAll(id, toggleWishlist)
    s.wishlist = s.wishlist.filter((w) => w.id !== id)
    if (toggleWishlist) s.wishlist.push({ id, handle: '' })
  } catch {
    setAll(id, was)
  }
})

const page = document.querySelector<HTMLElement>('[data-fk-wishlist]')
if (page) {
  const note = page.querySelector<HTMLElement>('[data-fk-wishlist-note]')!
  const list = page.querySelector<HTMLElement>('[data-fk-wishlist-list]')!
  getState().then(async (s) => {
    if (!s.signedIn) {
      note.innerHTML = '<a href="/account">Sign in</a> to see your saved products.'
      note.querySelector('a')!.addEventListener('click', (e) => (e.preventDefault(), signIn()))
    }
    else if (!s.wishlist.length) note.textContent = 'Nothing saved yet. Tap the heart on a product to save it.'
    else {
      const cards = await fetchCards('handles=' + s.wishlist.map((w) => encodeURIComponent(w.handle)).join(','))
      list.innerHTML = cards.map(cardHtml).join('')
      note.hidden = true
      document.dispatchEvent(new Event('fk:render'))
    }
  })
}
