import { describe, expect, test } from 'vitest'
import { MAX_UPLOAD_BYTES, validateUpload } from './uploads'

const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)])

describe('validateUpload', () => {
  test.each([
    ['PNG', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), 'image/png'],
    ['JPEG', bytes(0xff, 0xd8, 0xff, 0xe0), 'image/jpeg'],
    ['WebP', bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50), 'image/webp'],
    ['GIF', bytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61), 'image/gif'],
  ])('accepts a real %s by its signature', (_name, file, mime) => {
    expect(validateUpload(file)).toMatchObject({ ok: true, mime })
  })

  test('rejects SVG and HTML even when named like an image (content is what counts)', () => {
    const svg = new TextEncoder().encode('<svg onload="alert(1)"></svg>')
    expect(validateUpload(svg)).toEqual({
      ok: false,
      error: 'Upload a PNG, JPEG, WebP or GIF image.',
    })
  })

  test('rejects PDFs, empty and oversized files', () => {
    expect(validateUpload(bytes(0x25, 0x50, 0x44, 0x46, 0x2d))).toMatchObject({ ok: false })
    expect(validateUpload(new Uint8Array())).toMatchObject({ ok: false })
    expect(validateUpload(new Uint8Array(MAX_UPLOAD_BYTES + 1))).toMatchObject({
      ok: false,
      error: 'Images must be 8 MB or smaller.',
    })
  })
})
