import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOOLS, evaluate } from '../features/platform/calculator/calc'

const run = (id: string, v: Record<string, number>) => {
  const tool = TOOLS.find((t) => t.id === id)!
  const all = Object.fromEntries(tool.fields.map((f) => [f.key, v[f.key] ?? 0]))
  return Object.fromEntries(tool.run(all).map((r) => [r.label, r.value]))
}
const near = (a: number | null | undefined, b: number) => assert.ok(a != null && Math.abs(a - b) < 0.01, `${a} != ${b}`)

test('profit and loss goes from sales to net profit', () => {
  const r = run('pl', { sales: 1000, returns: 100, product: 300, marketing: 100, depreciation: 50, interest: 50, taxRate: 25 })
  near(r['Gross profit'], 600); near(r['EBITDA'], 500); near(r['EBIT (operating profit)'], 450); near(r['Net profit (net income)'], 300)
  near(run('pl', { marketing: 100, taxRate: 25 })['Income tax'], 0) // no tax on a loss
})

test('runway counts only what the business burns', () => {
  const r = run('cash', { opening: 1000, received: 100, paid: 300, invested: 200 })
  near(r['Cash at the end'], 1000); near(r['Monthly burn rate'], 200); near(r['Runway in months (blank: not burning cash)'], 5)
})

test('the suggested price really gives the wanted margin', () => {
  const v = { gst: 18, cost: 200, packaging: 20, shipping: 60, gateway: 2, commission: 10, ads: 50, rto: 20, rtoCost: 90, target: 20 }
  const price = run('unit', { ...v, price: 1000 })['Price needed for your margin (with GST)']!
  near(run('unit', { ...v, price })['Margin on price without GST'], 20)
})

test('GST, EMI, break-even and depreciation', () => {
  near(run('gst', { amount: 118, rate: 18, included: 1 })['Taxable value'], 100)
  near(run('emi', { loan: 100000, rate: 12, months: 12 })['EMI per month'], 8884.88)
  near(run('roi', { fixed: 1000, price: 100, variable: 70 })['Break-even units per month'], 34)
  near(run('dep', { cost: 1000, life: 5, wdv: 10, year: 2 })['WDV: depreciation in that year'], 90)
  assert.equal(run('roi', { price: 10, variable: 20 })['Break-even units per month'], null)
})

test('simple sums, and nothing but sums', () => {
  near(evaluate('(499 × 2 - 98) * 18%')!, 162)
  near(evaluate('2+3*4')!, 14)
  for (const bad of ['', '2+', 'alert(1)', '1/0', '(2', '2 2)']) assert.equal(evaluate(bad), null, bad)
})
