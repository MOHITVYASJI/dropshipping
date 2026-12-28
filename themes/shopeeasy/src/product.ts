// The product page's option pickers (templates/product.liquid): the chosen variant's price, SKU, availability
// and image follow the buyer's choices, and it's kept in the URL (?variant=id).
import type { Product, ProductVariant } from '@shopnex/storefront-sdk'
import { formatMoney } from '@shopnex/storefront-sdk/money'
import { t as tr } from '@shopnex/storefront-sdk/i18n'

const form = document.querySelector<HTMLElement>('[data-product-form]')
if (form) {
  const product = JSON.parse(form.querySelector('[data-product-json]')!.textContent!) as Product
  const q = <T extends HTMLElement = HTMLElement>(s: string) => form.querySelector<T>(s)
  const track = q('[data-slides]')!
  const slides = [...track.querySelectorAll<HTMLElement>('[data-slide]')]
  const full = (url: string) => new URL(url, location.href).href
  const addButton = q<HTMLButtonElement>('[data-add-to-cart]')!
  const buyButton = q<HTMLButtonElement>('[data-buy-now]')
  const optionButtons = [...form.querySelectorAll<HTMLButtonElement>('[data-option]')]
  const selection: Record<string, string> = {}
  for (const b of optionButtons)
    if (b.getAttribute('aria-pressed') === 'true') selection[b.dataset.option!] = b.dataset.value!

  const matches = (v: ProductVariant, s: Record<string, string>) =>
    v.selectedOptions.every((o) => s[o.name] === o.value)

  function mark(i: number) {
    const count = q('[data-count]')
    if (count) count.textContent = `${i + 1}/${slides.length}`
    form!.querySelectorAll<HTMLElement>('[data-thumb]').forEach((t) => {
      t.classList.toggle('active', full(t.dataset.thumb!) === full(slides[i]!.dataset.slide!))
    })
  }
  function showImage(url: string) {
    const i = slides.findIndex((s) => full(s.dataset.slide!) === full(url))
    if (i < 0) return
    track.scrollTo({ left: i * track.clientWidth })
    mark(i)
  }
  track.addEventListener('scroll', () => mark(Math.min(slides.length - 1, Math.round(track.scrollLeft / track.clientWidth))), { passive: true })

  const zoom = q<HTMLDialogElement>('[data-zoom]') ?? document.querySelector<HTMLDialogElement>('[data-zoom]')!
  zoom.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).tagName !== 'IMG') zoom.close()
  })

  function paint(updateUrl = true) {
    const variant = product.variants.find((v) => matches(v, selection))
    for (const b of optionButtons) {
      const name = b.dataset.option!
      b.setAttribute('aria-pressed', String(selection[name] === b.dataset.value))
      // A value is available when a variant with it (and the other current choices) can be bought
      const canBuy = product.variants.some(
        (v) => v.availableForSale && matches(v, { ...selection, [name]: b.dataset.value! }),
      )
      b.toggleAttribute('data-unavailable', !canBuy)
    }
    q('[data-add-label]')!.textContent = !variant
      ? tr('js.product.unavailable')
      : variant.availableForSale
        ? tr('js.product.add_to_cart')
        : tr('js.product.sold_out')
    addButton.disabled = !variant?.availableForSale
    if (buyButton) buyButton.disabled = addButton.disabled
    if (!variant) return
    addButton.dataset.addToCart = variant.id
    if (buyButton) buyButton.dataset.buyNow = variant.id
    q('[data-price]')!.textContent = formatMoney(variant.price)
    const compareAt =
      variant.compareAtPrice && variant.compareAtPrice.amountMinor > variant.price.amountMinor
        ? formatMoney(variant.compareAtPrice)
        : null
    const compareAtEl = q('[data-compare-at]')!
    compareAtEl.textContent = compareAt ?? ''
    compareAtEl.classList.toggle('d-none', !compareAt)
    const offEl = q('[data-off]')
    if (offEl) {
      const pct = compareAt ? Math.round(((variant.compareAtPrice!.amountMinor - variant.price.amountMinor) / variant.compareAtPrice!.amountMinor) * 100) : 0
      offEl.textContent = pct ? `${pct}% off` : ''
      offEl.classList.toggle('d-none', !pct)
    }
    q('[data-spec="sku"]')!.textContent = variant.sku ?? ''
    q('[data-spec-row="sku"]')!.hidden = !variant.sku
    if (variant.image) showImage(variant.image.url)
    if (!updateUrl) return
    const url = new URL(location.href)
    url.searchParams.set('variant', variant.id)
    history.replaceState(null, '', url)
  }

  form.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    const option = t.closest<HTMLButtonElement>('[data-option]')
    if (option) {
      selection[option.dataset.option!] = option.dataset.value!
      return paint()
    }
    const thumb = t.closest<HTMLElement>('[data-thumb]')
    if (thumb) return showImage(thumb.dataset.thumb!)
    const slide = t.closest<HTMLElement>('[data-slide]')
    if (slide) {
      zoom.querySelector('img')!.src = slide.dataset.slide!
      zoom.showModal()
    }
  })
  paint(false)
}
