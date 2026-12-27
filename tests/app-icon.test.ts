import assert from 'node:assert/strict'
import { test } from 'node:test'
import sharp from 'sharp'
import { renderIcon, uploadedIconName } from '../features/theme-engine/app-icon'

test('only our own uploaded pictures are used as the app icon', () => {
  const name = 'a'.repeat(32) + '.webp'
  assert.equal(uploadedIconName('/api/theme/media/' + name), name)
  for (const bad of [undefined, '', 'https://evil.example/x.png', '/api/theme/media/../secret', '/api/theme/media/' + 'a'.repeat(32) + '.mp4'])
    assert.equal(uploadedIconName(bad), null)
})

test('any picture becomes a square PNG of the asked size', async () => {
  const wide = await sharp({ create: { width: 300, height: 100, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.5 } } }).png().toBuffer()
  const meta = await sharp(await renderIcon(wide, 192)).metadata()
  assert.deepEqual([meta.format, meta.width, meta.height], ['png', 192, 192])
})
