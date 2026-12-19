import test from 'node:test'
import assert from 'node:assert/strict'
import { compact, embedFor } from '../features/theme-engine/play'

test('embedFor turns pasted links into players and rejects the rest', () => {
  assert.equal(embedFor('https://youtu.be/dQw4w9WgXcQ')?.kind, 'youtube')
  assert.match(embedFor('https://www.youtube.com/shorts/abc12345678')!.src, /embed\/abc12345678/)
  assert.equal(embedFor('https://www.instagram.com/reel/C1a2B3/')?.src, 'https://www.instagram.com/reel/C1a2B3/embed')
  assert.equal(embedFor('https://www.facebook.com/page/videos/123')?.kind, 'facebook')
  assert.equal(embedFor('https://cdn.example.com/a.mp4')?.kind, 'video')
  assert.equal(embedFor('http://youtu.be/dQw4w9WgXcQ'), null) // not https
  assert.equal(embedFor('javascript:alert(1)'), null)
  assert.equal(embedFor('https://example.com/page'), null)
})

test('compact counts', () => {
  assert.equal(compact(27000), '27K')
  assert.equal(compact(34500), '34.5K')
  assert.equal(compact(7), '7')
})
