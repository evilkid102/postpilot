import type { NextConfig } from 'next'

/**
 * Cache Components is intentionally OFF: almost every page is per-tenant data behind auth (or a
 * token-scoped review link), so the classic dynamic rendering model is simpler and safer to maintain.
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Frame-Options', value: 'DENY' },
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Post images (up to 8 MB) are uploaded through a Server Action.
  experimental: { serverActions: { bodySizeLimit: '9mb' } },
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
    },
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Review links carry a bearer token in the path: never leak it via Referer, never index it.
      {
        source: '/review/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ]
  },
}

export default nextConfig
