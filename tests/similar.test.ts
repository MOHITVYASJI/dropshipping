import { test } from 'node:test'
import assert from 'node:assert/strict'
import { similarProducts } from '../features/theme-engine/similar'

const p = (id: string, vendor = '', tags: string[] = [], collectionHandles: string[] = []) => ({ id, vendor, tags, collectionHandles })

test('same collection first, then brand, then tags, then the rest in catalog order', () => {
  const here = p('here', 'Acme', ['art', 'print'], ['posters'])
  const all = [p('plain'), p('tag', '', ['art']), p('brand', 'Acme'), p('coll', '', [], ['posters']), here]
  assert.deepEqual(similarProducts(all, here).map((x) => x.id), ['coll', 'brand', 'tag', 'plain'])
})

test('never lists the product itself and respects the limit', () => {
  const here = p('here')
  const all = [here, ...Array.from({ length: 20 }, (_, i) => p(`p${i}`))]
  const out = similarProducts(all, here, 12)
  assert.equal(out.length, 12)
  assert.ok(out.every((x) => x.id !== 'here'))
  assert.equal(out[0].id, 'p0')
})

test('products bought with this one in the same orders come before the other matches', () => {
  const mk = (id: string, collectionHandles: string[] = []) => ({ id, vendor: '', tags: [], collectionHandles })
  const rows = similarProducts([mk('x', ['c']), mk('y'), mk('z')], mk('p', ['c']), 12, new Map([['z', 2]]))
  assert.deepEqual(rows.map((r) => r.id), ['z', 'x', 'y'])
})
