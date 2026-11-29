// @vitest-environment node
import { describe, expect, test, vi } from 'vitest'
import {
  decryptSecret,
  encryptSecret,
  generateSigningSecret,
  parseEncryptionKey,
} from '@/lib/crypto'
import { assertSafeWebhookUrl, isPrivateAddress } from './url-guard'
import {
  classifyStatus,
  deliverWebhook,
  signPayload,
  verifySignature,
  type PublishPayload,
} from './webhook'

const KEY = parseEncryptionKey('a'.repeat(64))!

describe('secret encryption', () => {
  test('round-trips a secret and never stores it in plaintext', () => {
    const secret = generateSigningSecret()
    const sealed = encryptSecret(secret, KEY)
    expect(sealed).not.toContain(secret)
    expect(decryptSecret(sealed, KEY)).toBe(secret)
  })

  test('rejects tampered ciphertext', () => {
    const sealed = encryptSecret('whsec_test', KEY)
    const tampered = sealed.slice(0, -2) + (sealed.endsWith('A') ? 'BB' : 'AA')
    expect(() => decryptSecret(tampered, KEY)).toThrow()
  })

  test('rejects keys of the wrong length', () => {
    expect(() => parseEncryptionKey('abcd')).toThrow(/32 bytes/)
  })
})

describe('webhook signatures', () => {
  test('a receiver can verify a genuine signature', () => {
    const body = JSON.stringify({ hello: 'world' })
    const header = signPayload('whsec_x', body, 1_800_000_000)
    expect(verifySignature('whsec_x', body, header, 1_800_000_060)).toBe(true)
  })

  test('rejects a modified body, wrong secret or stale timestamp', () => {
    const header = signPayload('whsec_x', '{"a":1}', 1_800_000_000)
    expect(verifySignature('whsec_x', '{"a":2}', header, 1_800_000_000)).toBe(false)
    expect(verifySignature('whsec_y', '{"a":1}', header, 1_800_000_000)).toBe(false)
    expect(verifySignature('whsec_x', '{"a":1}', header, 1_800_001_000)).toBe(false)
  })

  test('retries server errors and rate limits but not other client errors', () => {
    expect(classifyStatus(204)).toEqual({ ok: true, status: 204 })
    expect(classifyStatus(503)).toMatchObject({ ok: false, retryable: true })
    expect(classifyStatus(429)).toMatchObject({ ok: false, retryable: true })
    expect(classifyStatus(400)).toMatchObject({ ok: false, retryable: false })
  })

  test('sends the delivery id as the idempotency key with a verifiable signature', async () => {
    // Arrange
    const fetchImpl = vi.fn(async () => new Response(null, { status: 200 }))
    const payload = { event: 'post.publish', delivery_id: 'job-1' } as unknown as PublishPayload
    // Act
    const outcome = await deliverWebhook(
      new URL('https://hooks.example.com/x'),
      'whsec_x',
      payload,
      fetchImpl as unknown as typeof fetch,
    )
    // Assert
    expect(outcome).toEqual({ ok: true, status: 200 })
    const [, init] = fetchImpl.mock.calls[0] as unknown as [URL, RequestInit]
    const headers = init.headers as Record<string, string>
    expect(headers['Idempotency-Key']).toBe('job-1')
    expect(init.redirect).toBe('manual')
    expect(verifySignature('whsec_x', init.body as string, headers['X-PostPilot-Signature']!)).toBe(
      true,
    )
  })

  test('network failures are retryable', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('fetch failed')
    })
    const outcome = await deliverWebhook(
      new URL('https://hooks.example.com/x'),
      's',
      { delivery_id: 'j' } as PublishPayload,
      fetchImpl as unknown as typeof fetch,
    )
    expect(outcome).toMatchObject({ ok: false, retryable: true, status: null })
  })
})

describe('webhook URL guard', () => {
  const publicDns = async () => ['93.184.216.34']

  test('accepts public https URLs', async () => {
    await expect(
      assertSafeWebhookUrl('https://hooks.zapier.com/abc', {
        allowPrivate: false,
        resolve: publicDns,
      }),
    ).resolves.toBeInstanceOf(URL)
  })

  test('rejects http, credentials, localhost and private addresses', async () => {
    const opts = { allowPrivate: false, resolve: publicDns }
    await expect(assertSafeWebhookUrl('http://hooks.example.com', opts)).rejects.toThrow(/https/)
    await expect(assertSafeWebhookUrl('https://u:p@hooks.example.com', opts)).rejects.toThrow(
      /credentials/,
    )
    await expect(assertSafeWebhookUrl('https://localhost:8080', opts)).rejects.toThrow(/public/)
    await expect(assertSafeWebhookUrl('https://169.254.169.254/latest', opts)).rejects.toThrow(
      /public/,
    )
    await expect(assertSafeWebhookUrl('https://[::1]/', opts)).rejects.toThrow(/public/)
  })

  test('rejects hostnames that resolve to a private address (DNS rebinding to internal hosts)', async () => {
    const internalDns = async () => ['10.0.0.5']
    await expect(
      assertSafeWebhookUrl('https://evil.example.com', {
        allowPrivate: false,
        resolve: internalDns,
      }),
    ).rejects.toThrow(/public/)
  })

  test('classifies private ranges', () => {
    expect(
      ['10.1.1.1', '172.20.0.1', '192.168.1.1', '127.0.0.1', '::ffff:10.0.0.1', 'fd00::1'].every(
        isPrivateAddress,
      ),
    ).toBe(true)
    expect(['8.8.8.8', '172.32.0.1', '2606:4700::1111'].some(isPrivateAddress)).toBe(false)
  })
})
