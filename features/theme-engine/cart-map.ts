import type { Cart } from './sdk/schemas'

export const COUNTRY = (process.env.NEXT_PUBLIC_DEFAULT_REGION ?? 'in').toLowerCase()

/**
 * Keystone's cart totals are display strings in en-US format ("₹1,499.00"), already divided into major units.
 * Back to integer minor units; `noDivision` currencies (JPY...) have no minor unit.
 */
export function parseMoney(text: unknown, noDivision = false): number {
  const n = Number(String(text ?? '').replace(/[^0-9.]/g, ''))
  if (!Number.isFinite(n)) return 0
  return Math.round(noDivision ? n : n * 100)
}

/** Our cart (activeCart JSON) as the SDK's Cart */
export function toSdkCart(c: any): Cart {
  const currencyCode = String(c.region?.currency?.code ?? 'inr').toUpperCase()
  const nd = !!c.region?.currency?.noDivisionCurrency
  const money = (text: unknown) => ({ amountMinor: parseMoney(text, nd), currencyCode })
  const lines = (c.lineItems ?? []).map((l: any) => {
    const v = l.productVariant
    const p = v?.product
    const thumb = l.thumbnail ?? p?.thumbnail ?? null
    const qty = Number(l.quantity) || 0
    const unit = parseMoney(l.unitPrice, nd)
    const orig = parseMoney(l.originalPrice, nd) || unit
    return {
      id: l.id,
      quantity: qty,
      merchandise: {
        id: v?.id ?? '',
        title: v?.title ?? l.title ?? '',
        sku: null,
        selectedOptions: [],
        image: thumb ? { id: null, url: thumb, altText: p?.title ?? null, width: null, height: null } : null,
        product: { id: p?.id ?? '', handle: p?.handle ?? '', title: p?.title ?? l.title ?? '' },
      },
      // shortcut: stock is re-checked by checkout, not here; add a stock query if oversells matter
      availableForSale: true,
      cost: {
        amountPerQuantity: { amountMinor: unit, currencyCode },
        compareAtAmountPerQuantity: orig > unit ? { amountMinor: orig, currencyCode } : null,
        subtotalAmount: { amountMinor: unit * qty, currencyCode },
        totalAmount: money(l.total),
      },
      discountAllocations: [],
    }
  })
  const now = new Date().toISOString()
  return {
    id: c.id,
    checkoutUrl: `/${COUNTRY}/checkout`,
    status: 'active',
    totalQuantity: lines.reduce((n: number, l: { quantity: number }) => n + l.quantity, 0),
    lines,
    cost: { subtotalAmount: money(c.subtotal), totalAmount: money(c.subtotal) },
    discountCodes: [],
    discountAllocations: [],
    customFields: {},
    orderId: null,
    createdAt: now,
    updatedAt: now,
  }
}
