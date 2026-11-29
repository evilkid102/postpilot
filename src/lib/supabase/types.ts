import type { Database } from './database.types'

type Tables = Database['public']['Tables']
type Enums = Database['public']['Enums']

export type Workspace = Tables['workspaces']['Row']
export type Brand = Tables['brands']['Row']
export type Post = Tables['posts']['Row']
export type PostComment = Tables['post_comments']['Row']
export type PostEvent = Tables['post_events']['Row']
export type ReviewLink = Tables['review_links']['Row']
export type PublishJob = Tables['publish_jobs']['Row']
export type PlanLimits = Tables['plan_limits']['Row']

export type PlanTier = Enums['plan_tier']
export type MemberRole = Enums['member_role']
export type PostStatus = Enums['post_status']
export type PostChannel = Enums['post_channel']
export type PublishJobStatus = Enums['publish_job_status']

export const MEMBER_ROLES: readonly MemberRole[] = ['owner', 'admin', 'member']
