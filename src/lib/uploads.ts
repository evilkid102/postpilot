/** Post media: images only in v1. Must match the `post-media` bucket limits in the migration. */
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024
export const MAX_MEDIA_PER_POST = 10

export type AllowedMime = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif'

const EXTENSIONS: Record<AllowedMime, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

/**
 * Identifies the file type from its first bytes ("magic numbers"). The browser-supplied
 * Content-Type and file name are never trusted.
 */
export function sniffMime(bytes: Uint8Array): AllowedMime | null {
  const starts = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b)
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp' // RIFF....WEBP
  if (starts([0x47, 0x49, 0x46, 0x38])) return 'image/gif' // GIF8
  return null
}

export type UploadCheck =
  { ok: true; mime: AllowedMime; extension: string } | { ok: false; error: string }

export function validateUpload(bytes: Uint8Array): UploadCheck {
  if (bytes.byteLength === 0) return { ok: false, error: 'The file is empty.' }
  if (bytes.byteLength > MAX_UPLOAD_BYTES)
    return { ok: false, error: 'Images must be 8 MB or smaller.' }
  const mime = sniffMime(bytes)
  if (!mime) return { ok: false, error: 'Upload a PNG, JPEG, WebP or GIF image.' }
  return { ok: true, mime, extension: EXTENSIONS[mime] }
}
