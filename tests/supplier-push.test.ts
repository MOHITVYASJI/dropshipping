import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCsv, parseItems } from '../features/supplier/push'

test('parseItems keeps good rows and reports bad ones', () => {
  const { items, errors } = parseItems([
    { sku: 'A1', title: 'Mug', price: '299', mrp: 499, stock: '7', images: 'https://x.test/a.jpg|ftp://bad|https://x.test/b.jpg', tags: 'mug, gift' },
    { sku: '', title: 'No sku', price: 10 },
    { sku: 'B', title: 'Free', price: 0 },
    { sku: 'C', title: 'Cheap MRP', price: 100, mrp: 50 },
  ])
  assert.equal(items.length, 1)
  assert.deepEqual(items[0].images, ['https://x.test/a.jpg', 'https://x.test/b.jpg'])
  assert.deepEqual(items[0].tags, ['mug', 'gift'])
  assert.equal(items[0].stock, 7)
  assert.equal(errors.length, 3)
})

test('parseCsv handles quotes, commas, CRLF and blank lines', () => {
  const rows = parseCsv('SKU,Title,Price\r\nA1,"Mug, 325ml ""photo""",299\r\n\r\nB2,Tee,599')
  assert.deepEqual(rows, [{ sku: 'A1', title: 'Mug, 325ml "photo"', price: '299' }, { sku: 'B2', title: 'Tee', price: '599' }])
})
