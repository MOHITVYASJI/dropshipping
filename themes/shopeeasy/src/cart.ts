// The cart drawer and the toast for cart errors (snippets/cart-drawer.liquid). The cart itself is
// @shopnex/storefront-sdk/cart (Storefront API); checkout is ShopNex's hosted page. Anything with
// data-add-to-cart="{variant id}" adds that variant, and data-cart-open opens the drawer.
import {
  $cart,
  $cartError,
  $cartOpen,
  addToCart,
  loadCart,
  reportCartError,
  setLineQuantity,
  type Cart,
} from '@shopnex/storefront-sdk/cart'
import { formatMoney } from '@shopnex/storefront-sdk/money'
import { t as tr } from '@shopnex/storefront-sdk/i18n'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const modal = $('[data-cart-modal]')
const pending = new Set<string>()

function renderCart(cart: Cart | null) {
  const lines = cart?.lines ?? []
  document.querySelectorAll<HTMLElement>('[data-cart-count]').forEach((el) => {
    el.textContent = String(cart?.totalQuantity ?? 0)
    el.hidden = !cart?.totalQuantity
  })
  $('[data-cart-lines]').innerHTML = lines.length
    ? lines
        .map((line) => {
          const m = line.merchandise
          const href = `/products/${encodeURIComponent(m.product.handle)}?variant=${encodeURIComponent(m.id)}`
          const image = m.image
            ? `<img src="${esc(m.image.url)}" alt="${esc(m.image.altText ?? m.product.title)}" loading="lazy">`
            : ''
          return `
          <div class="ks-line${pending.has(line.id) ? ' ks-line-pending' : ''}">
            <a href="${href}" class="ks-line-image">${image}</a>
            <div class="ks-line-info">
              <a href="${href}" class="ks-line-title">${esc(m.product.title)}</a>
              ${m.selectedOptions.length ? `<span class="small text-body-secondary">${esc(m.title)}</span>` : ''}
              ${line.availableForSale ? '' : `<span class="small text-danger">${esc(tr('js.cart.not_enough_stock'))}</span>`}
              <div class="ks-line-qty">
                <button type="button" class="btn btn-outline-secondary btn-sm" data-line-qty="${line.id}" data-qty="${line.quantity - 1}" aria-label="${esc(line.quantity === 1 ? tr('js.cart.remove') : tr('js.cart.one_fewer'))}">−</button>
                <span>${line.quantity}</span>
                <button type="button" class="btn btn-outline-secondary btn-sm" data-line-qty="${line.id}" data-qty="${line.quantity + 1}" aria-label="${esc(tr('js.cart.one_more'))}">+</button>
                <button type="button" class="btn btn-link btn-sm ms-auto" data-line-qty="${line.id}" data-qty="0">${esc(tr('js.cart.remove'))}</button>
              </div>
            </div>
            <span class="ks-line-total">${formatMoney(line.cost.totalAmount)}</span>
          </div>`
        })
        .join('')
    : `<p class="text-body-secondary py-3 m-0">${esc(tr('js.cart.empty'))}</p>`

  $('[data-cart-summary]').hidden = lines.length === 0
  if (!cart || !lines.length) return
  $('[data-cart-discounts]').innerHTML = cart.discountAllocations
    .map(
      (d) => `
        <div class="d-flex justify-content-between small mb-2">
          <span>${esc(tr('js.cart.discount', { code: d.code }))}</span><span>−${formatMoney(d.discountedAmount)}</span>
        </div>`,
    )
    .join('')
  $('[data-cart-total]').textContent = formatMoney(cart.cost.totalAmount)
  $<HTMLAnchorElement>('[data-cart-checkout]').href = cart.checkoutUrl
}

// ── open / close ──
$cartOpen.subscribe((open) => {
  modal.classList.toggle('open', open)
  document.body.style.overflow = open ? 'hidden' : ''
})
modal.addEventListener('click', (e) => {
  if (e.target === modal || (e.target as HTMLElement).closest('[data-cart-close]')) $cartOpen.set(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $cartOpen.set(false)
})

// ── toast ──
let toastTimer: number
$cartError.subscribe((message) => {
  const toast = $('[data-toast]')
  toast.textContent = message ?? ''
  toast.hidden = !message
  clearTimeout(toastTimer)
  if (message) toastTimer = window.setTimeout(() => $cartError.set(null), 4000)
})

// ── buy now: ask how many, then go to the address step (no cart drawer in between) ──
function askQuantity(id: string) {
  const sheet = document.createElement('dialog')
  sheet.setAttribute('aria-label', 'Choose quantity')
  sheet.style.cssText = 'margin:auto auto 0;width:min(100%,420px);border:0;border-radius:16px 16px 0 0;padding:20px;box-shadow:0 -8px 32px rgba(0,0,0,.25)'
  const btn = 'min-width:44px;height:44px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#0b1f4d;font-size:18px;cursor:pointer'
  sheet.innerHTML = `<p style="font-weight:700;margin:0 0 12px">How many do you want?</p>
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">
      <button type="button" data-step="-1" aria-label="Less" style="${btn}">−</button>
      <input type="number" inputmode="numeric" min="1" max="10" value="1" aria-label="Quantity" style="${btn};width:72px;text-align:center">
      <button type="button" data-step="1" aria-label="More" style="${btn}">+</button>
    </div>
    <p role="alert" style="color:#b91c1c;margin:0 0 8px"></p>
    <div style="display:flex;gap:8px">
      <button type="button" data-close style="${btn};flex:1;font-size:15px">Cancel</button>
      <button type="button" data-go style="${btn};flex:2;font-size:15px;font-weight:700;background:#f26a0d;border-color:#f26a0d;color:#fff">Continue</button>
    </div>`
  const input = sheet.querySelector('input')!
  const go = sheet.querySelector<HTMLButtonElement>('[data-go]')!
  const qty = () => Math.min(10, Math.max(1, Math.round(Number(input.value)) || 1))
  sheet.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement
    if (t === sheet || t.closest('[data-close]')) return sheet.close()
    const step = t.closest<HTMLElement>('[data-step]')
    if (step) return void (input.value = String(Math.min(10, Math.max(1, qty() + Number(step.dataset.step)))))
    if (!t.closest('[data-go]') || go.disabled) return
    go.disabled = true
    go.textContent = 'Please wait…'
    try {
      await addToCart(id, qty(), false)
      // Buying again must not stack on top of what an earlier try left in the cart
      const line = $cart.get()?.lines.find((l) => l.merchandise.id === id)
      if (line && line.quantity !== qty()) await setLineQuantity(line.id, qty())
      const url = $cart.get()?.checkoutUrl
      if (!url) throw new Error('Checkout is not available. Please try again.')
      const to = new URL(url, location.href)
      to.searchParams.set('step', 'address')
      location.href = to.href
    } catch (error) {
      sheet.querySelector('[role=alert]')!.textContent = error instanceof Error ? error.message : 'Please try again.'
      go.disabled = false
      go.textContent = 'Continue'
    }
  })
  sheet.addEventListener('close', () => sheet.remove())
  document.body.append(sheet)
  sheet.showModal()
}

// ── actions ──
document.addEventListener('click', async (e) => {
  const t = e.target as HTMLElement
  if (t.closest('[data-cart-open]')) return $cartOpen.set(true)

  const add = t.closest<HTMLButtonElement>('[data-add-to-cart]')
  if (add && !add.disabled) {
    const label = add.innerHTML
    add.disabled = true
    add.textContent = tr('js.cart.adding')
    try {
      await addToCart(add.dataset.addToCart!)
    } catch (error) {
      reportCartError(error)
    } finally {
      add.disabled = false
      add.innerHTML = label
    }
    return
  }

  const buy = t.closest<HTMLButtonElement>('[data-buy-now]')
  if (buy && !buy.disabled) {
    askQuantity(buy.dataset.buyNow!)
    return
  }

  const qty = t.closest<HTMLElement>('[data-line-qty]')
  if (qty) {
    const id = qty.dataset.lineQty!
    if (pending.has(id)) return
    pending.add(id)
    renderCart($cart.get())
    try {
      await setLineQuantity(id, Number(qty.dataset.qty))
    } catch (error) {
      reportCartError(error)
    } finally {
      pending.delete(id)
      renderCart($cart.get())
    }
  }
})

$cart.subscribe(renderCart)
loadCart()
