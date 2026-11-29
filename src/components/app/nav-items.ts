import {
  BarChart3,
  CalendarDays,
  CheckCheck,
  LayoutDashboard,
  ListTodo,
  Palette,
  Send,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react'

export type NavCountKey = 'approvals' | 'publishFailures'

export interface NavItem {
  label: string
  path: string
  icon: LucideIcon
  countKey?: NavCountKey
}

/** Workspace pages, relative to /w/[slug]. */
export const MAIN_NAV: NavItem[] = [
  { label: 'Overview', path: '', icon: LayoutDashboard },
  { label: 'Calendar', path: '/calendar', icon: CalendarDays },
  { label: 'Posts', path: '/posts', icon: ListTodo },
  { label: 'Approvals', path: '/approvals', icon: CheckCheck, countKey: 'approvals' },
  { label: 'Analytics', path: '/analytics', icon: BarChart3 },
  { label: 'Publishing', path: '/publishing', icon: Send, countKey: 'publishFailures' },
]

export const AGENCY_NAV: NavItem[] = [
  { label: 'Brands', path: '/brands', icon: Palette },
  { label: 'Team', path: '/team', icon: Users },
  { label: 'Settings', path: '/settings', icon: Settings },
]

export const SEGMENT_LABELS: Record<string, string> = {
  calendar: 'Calendar',
  posts: 'Posts',
  approvals: 'Approvals',
  analytics: 'Analytics',
  publishing: 'Publishing',
  brands: 'Brands',
  team: 'Team',
  settings: 'Settings',
  billing: 'Billing',
  new: 'New post',
}
