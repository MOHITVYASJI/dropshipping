import assert from 'node:assert/strict'
import test from 'node:test'
import { checkoutStep } from '../features/storefront/modules/checkout/components/checkout-steps/step'

test('checkout shows one step and never skips an unfilled one', () => {
  assert.equal(checkoutStep(null, false, false), 'address')
  assert.equal(checkoutStep('payment', false, false), 'address')
  assert.equal(checkoutStep(null, true, false), 'delivery')
  assert.equal(checkoutStep('review', true, false), 'delivery')
  assert.equal(checkoutStep(null, true, true), 'payment')
  assert.equal(checkoutStep('address', true, true), 'address')
  assert.equal(checkoutStep('review', true, true), 'review')
})
