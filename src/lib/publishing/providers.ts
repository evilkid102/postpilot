import type { PostChannel } from '@/lib/supabase/types'

/**
 * Publishing destinations. Only the webhook adapter works out of the box. Native network
 * publishing needs each platform's developer app review, so those are listed honestly as
 * unavailable until a buyer completes review and implements the adapter (see docs/integrations.md).
 */
export interface ProviderInfo {
  id: 'webhook' | PostChannel
  name: string
  status: 'available' | 'requires_platform_approval'
  description: string
  docsUrl?: string
}

export const PROVIDERS: ProviderInfo[] = [
  {
    id: 'webhook',
    name: 'Signed webhook',
    status: 'available',
    description:
      'Send approved posts to Zapier, Make, n8n or your own endpoint at their scheduled time. Every delivery is HMAC-signed and retried on failure.',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    status: 'requires_platform_approval',
    description:
      'Meta Graph API content publishing. Requires Meta app review and a business account.',
    docsUrl: 'https://developers.facebook.com/docs/instagram-platform/content-publishing',
  },
  {
    id: 'facebook',
    name: 'Facebook Pages',
    status: 'requires_platform_approval',
    description: 'Meta Graph API page publishing. Requires Meta app review.',
    docsUrl: 'https://developers.facebook.com/docs/pages-api',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    status: 'requires_platform_approval',
    description: 'Community Management API. Company-page posting access is restricted by LinkedIn.',
    docsUrl: 'https://learn.microsoft.com/linkedin/marketing/community-management/',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    status: 'requires_platform_approval',
    description: 'Content Posting API. Requires TikTok app audit before posts can be public.',
    docsUrl: 'https://developers.tiktok.com/doc/content-posting-api-get-started',
  },
  {
    id: 'x',
    name: 'X',
    status: 'requires_platform_approval',
    description: 'X API v2 posting. Requires a paid API tier.',
    docsUrl: 'https://developer.x.com/en/docs/x-api',
  },
]
