import test from 'node:test'
import assert from 'node:assert/strict'
import { parseMoney, toSdkCart } from '../features/theme-engine/cart-map'

test('parseMoney reads en-US currency strings into minor units', () => {
  assert.equal(parseMoney('₹499.00'), 49900)
  assert.equal(parseMoney('$1,234.56'), 123456)
  assert.equal(parseMoney('¥1,500', true), 1500)
  assert.equal(parseMoney(null), 0)
  assert.equal(parseMoney('No price available'), 0)
})

test('toSdkCart maps lines and totals', () => {
  const cart = toSdkCart({
    id: 'c1', subtotal: '₹998.00', region: { currency: { code: 'inr' } },
    lineItems: [{ id: 'l1', quantity: 2, unitPrice: '₹499.00', originalPrice: '₹599.00', total: '₹998.00', title: 'Tee',
      productVariant: { id: 'v1', title: 'M', product: { id: 'p1', handle: 'tee', title: 'Tee', thumbnail: '/t.jpg' } } }],
  })
  assert.equal(cart.totalQuantity, 2)
  assert.equal(cart.lines[0]!.cost.amountPerQuantity.amountMinor, 49900)
  assert.equal(cart.lines[0]!.cost.compareAtAmountPerQuantity?.amountMinor, 59900)
  assert.equal(cart.cost.subtotalAmount.amountMinor, 99800)
})
