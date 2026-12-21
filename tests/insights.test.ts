import assert from 'node:assert/strict'
import { test } from 'node:test'
import { funnel, searches, togetherCounts, topPairs } from '../features/insights/stats'

const ev = (type: any, productId = '', query = '', results: number | null = null) => ({ type, productId, query, results })

test('funnel counts views and carts per product and the cart rate', () => {
  const rows = funnel([ev('view', 'a'), ev('view', 'a'), ev('view', 'a'), ev('view', 'a'), ev('cart', 'a'), ev('view', 'b')], new Map([['a', 2]]))
  assert.deepEqual(rows[0], { id: 'a', views: 4, carts: 1, sold: 2, cartRate: 25 })
  assert.equal(rows[1]!.cartRate, 0)
})

test('searches are grouped ignoring case and the empty ones listed apart', () => {
  const s = searches([ev('search', '', 'Mug', 3), ev('search', '', 'mug ', 0), ev('search', '', 'poster', 0)])
  assert.equal(s.top[0]!.q, 'mug')
  assert.equal(s.top[0]!.n, 2)
  assert.deepEqual(s.empty.map((r) => r.q), ['mug', 'poster'])
})

test('products in one order count as bought together, a repeat of one product does not pair it with itself', () => {
  const baskets = [['a', 'b'], ['a', 'b', 'c'], ['a', 'a'], ['c']]
  const t = togetherCounts(baskets)
  assert.equal(t.get('a')!.get('b'), 2)
  assert.equal(t.get('b')!.get('c'), 1)
  assert.equal(t.get('a')!.has('a'), false)
  assert.deepEqual(topPairs(baskets, 1), [{ a: 'a', b: 'b', n: 2 }])
})
