import test from 'node:test'
import assert from 'node:assert/strict'
import { isCheckoutStep } from '../features/storefront/lib/data/step-redirect'

test('checkout only redirects to its own steps', () => {
  assert.ok(isCheckoutStep('/in/checkout?step=payment'))
  for (const bad of ['https://evil.com', '//evil.com/checkout?step=payment', '/in/checkout?step=payment&x=1', '/in/account', undefined]) {
    assert.equal(isCheckoutStep(bad), false)
  }
})
