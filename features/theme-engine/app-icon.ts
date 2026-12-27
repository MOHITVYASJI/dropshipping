// The installed app's icon, as uploaded from the dashboard. Only our own uploads are read, never an outside address.
import sharp from 'sharp'
import { MEDIA_NAME } from '../keystone/media/storage'

export const ICON_SIZES = [180, 192, 512]

export function uploadedIconName(value: unknown) {
  const name = typeof value === 'string' && value.startsWith('/api/theme/media/') ? value.slice('/api/theme/media/'.length) : ''
  return MEDIA_NAME.test(name) && !name.endsWith('.mp4') ? name : null
}

export const renderIcon = (input: Buffer, size: number) =>
  sharp(input).resize(size, size, { fit: 'contain', background: '#fff' }).flatten({ background: '#fff' }).png().toBuffer()
