import { test } from 'node:test'
import assert from 'node:assert/strict'
import { answer, askModel, understand } from '../features/assistant'

const p = (title: string, price: number, description = '') =>
  ({ title, handle: title.toLowerCase().replace(/\W+/g, '-'), description, tags: [], collectionHandles: [], availableForSale: true, customFields: {}, priceRange: { minVariantPrice: { amountMinor: price * 100, currencyCode: 'INR' } } }) as any
const shop = [p('Photo Mug', 299, 'personalised gift'), p("Men's Leather Wallet", 499), p('Silver Earrings jewellery', 799), p('Printed T-shirt', 450)]

test('reads who, occasion and budget from Hinglish, and does not take age as money', () => {
  const w = understand(['meri 20 years ki sister he usko uske birthday pr kya gift kar sakta hu 500 tak'])
  assert.deepEqual([w.who, w.occasion, w.max, w.hinglish], ['sister', 'birthday', 500, true])
  assert.equal(understand(['gift for my 20 year old sister']).max, undefined)
})

test('keeps within budget, skips men items for a sister, remembers earlier messages', () => {
  const titles = answer(shop, ['gift for my sister', 'under 500']).products.map((x) => x.title)
  assert.ok(titles.includes('Photo Mug'))
  assert.ok(!titles.includes("Men's Leather Wallet") && !titles.includes('Silver Earrings jewellery'))
})

test('a product type is matched, a delivery question gets no products', () => {
  assert.deepEqual(answer(shop, ['show me mugs']).products.map((x) => x.title), ['Photo Mug'])
  const help = answer(shop, ['delivery kab aayegi, kitne din?'])
  assert.equal(help.products.length, 0)
  assert.match(help.reply, /\/policies\/shipping/)
})

test('the model can only pick listed products, and a failure falls back', async () => {
  process.env.AI_API_KEY = 'test'
  const ok = (async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"reply":"Try this","picks":[1,99,1]}' } }] }))) as typeof fetch
  assert.equal((await askModel(shop, ['mug'], ok))!.products.length, 1)
  assert.equal(await askModel(shop, ['mug'], (async () => new Response('', { status: 429 })) as typeof fetch), null)
  delete process.env.AI_API_KEY
})
