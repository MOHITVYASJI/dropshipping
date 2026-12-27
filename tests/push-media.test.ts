import { test } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { parseSubscription, vapidKeys } from '../features/push'
import { optimizeImage } from '../features/keystone/media/optimize'
import { playBanner } from '../features/theme-engine/play'

const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }

test('only real push services are accepted', () => {
  assert.ok(parseSubscription({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys }))
  assert.ok(parseSubscription({ endpoint: 'https://web.push.apple.com/abc', keys }))
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.evil.com/x', 'https://fcm.googleapis.com:8080/x', 'nope'])
    assert.equal(parseSubscription({ endpoint, keys }), null)
})

test('vapid key is stable for one secret and missing without one', () => {
  assert.deepEqual(vapidKeys('x'.repeat(32)), vapidKeys('x'.repeat(32)))
  assert.equal(Buffer.from(vapidKeys('x'.repeat(32))!.publicKey, 'base64url').length, 65)
  assert.equal(vapidKeys(''), null)
})

test('an uploaded picture comes out as smaller WebP, at most 1920 wide', async () => {
  const png = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: '#f26a0d' } }).png({ compressionLevel: 0 }).toBuffer()
  const out = await optimizeImage(png, 'image/png')
  const meta = await sharp(out.data).metadata()
  assert.equal(meta.format, 'webp')
  assert.equal(meta.width, 1920)
  assert.ok(out.data.length < png.length)
})

test('the Play banner never links to a script address', () => {
  const html = playBanner({ play_banner: '/api/theme/media/' + 'a'.repeat(32) + '.webp', play_banner_link: 'javascript:alert(1)' } as any)
  assert.ok(!html.includes('javascript:'))
})
