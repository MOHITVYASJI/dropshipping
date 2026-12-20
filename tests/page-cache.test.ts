import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cachedPage, clearPageCache, type Snapshot } from '../features/theme-engine/page-cache'

const snap = (body: string, at: number): Snapshot => ({ at, status: 200, type: 'text/html', body })

test('a fresh copy is served without rendering, a stale one is served while it is rebuilt', async () => {
  clearPageCache()
  let renders = 0
  const render = (t: number) => async () => (renders++, snap(`v${renders}`, t))
  assert.equal((await cachedPage('/a', render(0), 0)).from, 'miss')
  assert.equal((await cachedPage('/a', render(5_000), 5_000)).from, 'hit')
  assert.equal(renders, 1)
  const stale = await cachedPage('/a', render(30_000), 30_000)
  assert.equal(stale.from, 'stale')
  assert.equal(stale.page?.body, 'v1')
  await new Promise((r) => setTimeout(r, 10)) // the rebuild finishes
  assert.equal(renders, 2)
})

test('a page that fails to render is not kept', async () => {
  clearPageCache()
  assert.equal((await cachedPage('/b', async () => null, 0)).page, null)
  assert.equal((await cachedPage('/b', async () => snap('ok', 1), 1)).from, 'miss')
})

test('a copy older than five minutes is rendered again', async () => {
  clearPageCache()
  await cachedPage('/c', async () => snap('old', 0), 0)
  assert.equal((await cachedPage('/c', async () => snap('new', 400_000), 400_000)).page?.body, 'new')
})
