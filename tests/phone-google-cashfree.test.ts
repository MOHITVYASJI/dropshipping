import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import { indianMobile, openPhone, otpHash, sealPhone } from '../features/keystone/security/phone'
import { googleAccount } from '../features/keystone/security/google'
import { createPaymentFunction, getPaymentStatusFunction, handleWebhookFunction } from '../features/integrations/payment/cashfree'

test('phone numbers, the remembered-number cookie and code hashes', () => {
  process.env.SESSION_SECRET = 's'.repeat(40)
  for (const ok of ['9876543210', '+91 98765 43210', '09876543210', '919876543210']) assert.equal(indianMobile(ok), '9876543210')
  for (const bad of ['', '12345', '5876543210', '98765432101']) assert.equal(indianMobile(bad), '')
  assert.equal(openPhone(sealPhone('9876543210')), '9876543210')
  assert.equal(openPhone('9876543210.forged'), '')
  assert.equal(openPhone(sealPhone('9876543210').replace('9876543210', '9876543211')), '')
  assert.notEqual(otpHash('a', '9876543210', '111111'), otpHash('b', '9876543210', '111111'))
})

test('Google sign-in refuses bad claims, staff and unlinked password accounts', async () => {
  const claims = { sub: 'g1', email: 'a@b.com', email_verified: true, aud: 'cid', iss: 'https://accounts.google.com', exp: Date.now() / 1000 + 60 }
  const sudo = (linked: any, taken: any) => ({ prisma: { user: { findFirst: async ({ where }: any) => (where.googleId ? linked : where.email && taken) } } })
  assert.deepEqual(await googleAccount(sudo(null, null), { ...claims, aud: 'other' }, 'cid'), { error: 'failed' })
  assert.deepEqual(await googleAccount(sudo(null, null), { ...claims, email_verified: false }, 'cid'), { error: 'failed' })
  assert.deepEqual(await googleAccount(sudo({ id: 'u1' }, null), claims, 'cid'), { id: 'u1' })
  assert.deepEqual(await googleAccount(sudo({ id: 'u1', roleId: 'r' }, null), claims, 'cid'), { error: 'staff' })
  assert.deepEqual(await googleAccount(sudo(null, { id: 'u2', hasAccount: true }), claims, 'cid'), { error: 'password' })
})

test('Cashfree: rupees on the wire, paise inside, signed webhooks only', async (t) => {
  Object.assign(process.env, { CASHFREE_APP_ID: 'id', CASHFREE_SECRET_KEY: 'secret' })
  const sent: any[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: any) => {
    sent.push([url, init.body && JSON.parse(init.body)])
    return new Response(JSON.stringify({ order_id: 'bz_c1_x', payment_session_id: 's', order_status: 'PAID', order_amount: 559, order_currency: 'INR' }))
  })
  const data = await createPaymentFunction({ cart: { id: 'c1', shippingAddress: { phone: '+91 9876543210' } }, amount: 55900, currency: 'inr' })
  assert.equal(data.mode, 'sandbox')
  assert.equal(sent[0][1].order_amount, 559)
  assert.equal(sent[0][1].customer_details.customer_phone, '9876543210')
  const status = await getPaymentStatusFunction({ paymentId: 'bz_c1_x' })
  assert.deepEqual([status.status, status.amount], ['succeeded', 55900])

  const event = { type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: 'bz_c1_x' }, payment: { cf_payment_id: 1, payment_status: 'SUCCESS', payment_amount: 559, payment_currency: 'INR' } } }
  const raw = JSON.stringify(event)
  const sign = createHmac('sha256', 'secret').update('123' + raw).digest('base64')
  const headers = { __rawbody: raw, 'x-webhook-timestamp': '123', 'x-webhook-signature': sign }
  const verified = await handleWebhookFunction({ event, headers })
  assert.deepEqual([verified.resource.paid, verified.resource.amount, verified.resource.metadata.cartId], [true, 55900, 'c1'])
  await assert.rejects(handleWebhookFunction({ event, headers: { ...headers, 'x-webhook-signature': 'no' } }))
})
