import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkListing, earnings, handleFor, sellerShare } from '../features/seller/rules'

test('the seller keeps the sale minus the commission, rounded in the store favour', () => {
  assert.equal(sellerShare(49900, 10), 44910)
  assert.equal(sellerShare(333, 10), 299) // 33.3 → 34 kept by the store
  assert.equal(sellerShare(1000, 0), 1000)
})

test('earnings add up and payouts come off the balance', () => {
  const e = earnings([49900, 29900], 10, [300])
  assert.deepEqual(e, { gross: 79800, commission: 7980, net: 71820, paid: 30000, balance: 41820 })
  assert.deepEqual(earnings([], 10, []), { gross: 0, commission: 0, net: 0, paid: 0, balance: 0 })
})

test('a listing is checked and cleaned', () => {
  const ok = checkListing({ title: '  Sunset painting ', description: 'A4 acrylic painting on canvas', price: '499', mrp: '699', stock: '3', collection: 'art' })
  assert.deepEqual(ok, { value: { title: 'Sunset painting', description: 'A4 acrylic painting on canvas', price: 499, mrp: 699, stock: 3, collection: 'art' } })
  for (const bad of [{ title: 'ab' }, { price: '0' }, { price: '12.5' }, { mrp: '100' }, { stock: '0' }, { description: 'short' }]) {
    const out = checkListing({ title: 'Nice art', description: 'Long enough description', price: '499', stock: '2', ...bad })
    assert.ok('error' in out, JSON.stringify(bad))
  }
})

test('handles are safe web names', () => {
  assert.equal(handleFor('  Sunset & Moon!! ', 'k3f9'), 'sunset-moon-k3f9')
  assert.equal(handleFor('???', 'k3f9'), 'item-k3f9')
})
