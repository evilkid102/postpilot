/**
 * Only allow same-origin relative paths as post-login destinations (prevents open redirects such
 * as `?next=//evil.com` or `?next=https://evil.com`).
 */
export function safeRedirectPath(next: unknown, fallback = '/onboarding'): string {
  if (typeof next !== 'string' || next.length > 512) return fallback
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback
  if (/[\r\n]/.test(next)) return fallback
  return next
}
