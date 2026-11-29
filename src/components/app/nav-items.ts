import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Building2,
  FileText,
  Landmark,
  LayoutDashboard,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  path: string
  icon: LucideIcon
  countKey?: 'suggestions' | 'exceptions'
}

/** Firm-wide pages, relative to /w/[slug]. */
export const FIRM_NAV: NavItem[] = [
  { label: 'Overview', path: '', icon: LayoutDashboard },
  { label: 'Clients', path: '/clients', icon: Building2 },
]

/** Per-client pages, relative to /w/[slug]/c/[entityId]. */
export const CLIENT_NAV: NavItem[] = [
  { label: 'Reconcile', path: '/reconcile', icon: ArrowLeftRight, countKey: 'suggestions' },
  { label: 'Invoices', path: '/invoices', icon: FileText },
  { label: 'Bank transactions', path: '/transactions', icon: Landmark },
  { label: 'Exceptions', path: '/exceptions', icon: AlertTriangle, countKey: 'exceptions' },
  { label: 'Reports', path: '/reports', icon: BarChart3 },
]

export const SETTINGS_NAV: NavItem[] = [
  { label: 'Team', path: '/team', icon: Users },
  { label: 'Settings', path: '/settings', icon: Settings },
]

export const SEGMENT_LABELS: Record<string, string> = {
  clients: 'Clients',
  reconcile: 'Reconcile',
  invoices: 'Invoices',
  transactions: 'Bank transactions',
  exceptions: 'Exceptions',
  reports: 'Reports',
  team: 'Team',
  settings: 'Settings',
  billing: 'Billing',
  new: 'New',
  import: 'Import',
}
