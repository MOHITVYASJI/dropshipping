import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adReport } from '../features/ads/report'

const ev = (type: string, sid: string, campaign = 'Diwali', placement = 'Instagram_Reels', extra: object = {}) => ({ type, campaign, content: 'Ad 1', placement, sid, orderId: '', value: null, ...extra })

test('spend, visitors, carts, orders and ROAS line up per campaign, matching names ignoring case', () => {
  const r = adReport(
    [ev('visit', 'a'), ev('visit', 'a'), ev('visit', 'b'), ev('cart', 'a'), ev('order', 'a', 'diwali', 'x', { orderId: 'o1', value: 150000 }), ev('order', 'a', 'Diwali', 'x', { orderId: 'o1', value: 150000 })],
    [{ campaign: 'DIWALI', amountRupees: 500, impressions: 1000, clicks: 40 }, { campaign: 'Diwali', amountRupees: 500, impressions: null, clicks: null }],
  ).campaigns
  assert.equal(r.length, 1)
  assert.deepEqual(r[0], { name: 'Diwali', spend: 1000, impressions: 1000, clicks: 40, visitors: 2, carts: 1, orders: 1, revenue: 1500, roas: 1.5, costPerOrder: 1000, costPerVisitor: 500 })
})

test('placements split the same visitors by where the ad was shown, and traffic without a campaign is ignored', () => {
  const r = adReport([ev('visit', 'a', 'C', 'Facebook_Feed'), ev('visit', 'b', 'C', 'Instagram_Reels'), ev('visit', 'c', ''), ev('visit', 'd', 'C', '')], [])
  assert.deepEqual(r.placements.map((p) => [p.name, p.visitors]).sort(), [['Facebook_Feed', 1], ['Instagram_Reels', 1]])
  assert.equal(r.campaigns[0]!.visitors, 3)
  assert.equal(r.campaigns[0]!.roas, null)
})
