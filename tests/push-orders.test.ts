import assert from 'node:assert/strict'
import test from 'node:test'
import { notifyDelivered, nudgeCheckouts } from '../features/push'

test('a delivered guest order notifies the checkout browser and opens the reviews', async () => {
  const seen: any[] = []
  const prisma = {
    order: { findUnique: async () => ({ displayId: 7, userId: null, cart: { id: 'c1', userId: 'guest1' }, lineItems: [{ productVariant: { product: { title: 'Mug', handle: 'mug' } } }] }) },
    pushSubscription: { findMany: async (q: any) => { seen.push(q.where.OR); return [{ id: 's1' }] } },
  }
  const sent: any[] = []
  await notifyDelivered(prisma, 'o1', async (_p, _s, m) => { sent.push(m); return { sent: 1, failed: 0 } })
  assert.deepEqual(seen[0], [{ userId: { in: ['guest1'] } }, { cartId: 'c1' }])
  assert.equal(sent[0].url, '/products/mug#reviews')
})

test('an unfinished checkout is reminded once', async () => {
  const sub = { id: 's1', cartId: 'c1', nudgedCartId: '' }
  const prisma = {
    pushSubscription: {
      findMany: async () => [sub],
      updateMany: async ({ data }: any) => { if (sub.nudgedCartId === data.nudgedCartId) return { count: 0 }; Object.assign(sub, data); return { count: 1 } },
    },
    cart: { findMany: async () => [{ id: 'c1', region: { countries: [{ iso2: 'in' }] } }] },
  }
  const sent: any[] = []
  const send = async (_p: any, _s: any, m: any) => { sent.push(m); return { sent: 1, failed: 0 } }
  assert.equal(await nudgeCheckouts(prisma, new Date(), send), 1)
  assert.equal(await nudgeCheckouts(prisma, new Date(), send), 0)
  assert.equal(sent.length, 1)
  assert.equal(sent[0].url, '/in/checkout')
})
