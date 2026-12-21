import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rank } from '../features/trends/score'

const r = (seed: string, source: 'amazon' | 'google', phrases: string[]) => ({ seed, source, phrases })

test('a phrase both Amazon and Google suggest outranks one only Google suggests, and the seed itself is left out', () => {
  const ideas = rank(
    [r('mug', 'amazon', ['mug', 'photo mug for gift']), r('mug', 'google', ['photo mug for gift', 'mug cup set'])],
    [],
    [],
  )
  assert.deepEqual(ideas.map((i) => i.phrase), ['photo mug for gift', 'mug cup set'])
  assert.deepEqual(ideas[0]!.sources, ['amazon', 'google'])
})

test('suggestions earlier in the list score more', () => {
  const ideas = rank([r('lamp', 'google', ['a lamp', 'b lamp', 'c lamp'])], [], [])
  assert.deepEqual(ideas.map((i) => i.phrase), ['a lamp', 'b lamp', 'c lamp'])
})

test('a phrase on the Google trending list is marked and lifted', () => {
  const ideas = rank([r('tshirt', 'google', ['oversized tshirt', 'couple tshirt'])], ['couple tshirt design'], [])
  assert.equal(ideas[0]!.phrase, 'couple tshirt')
  assert.equal(ideas[0]!.trending, true)
  assert.equal(ideas[1]!.trending, false)
})

test('products the shop already has are marked sold, ignoring plurals', () => {
  const ideas = rank([r('mug', 'google', ['custom mugs', 'led strip lights'])], [], ['Custom Mug', 'Polo shirt'])
  assert.equal(ideas.find((i) => i.phrase === 'custom mugs')!.sold, true)
  assert.equal(ideas.find((i) => i.phrase === 'led strip lights')!.sold, false)
})
