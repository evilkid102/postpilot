'use client'

import { Check, ChevronsLeft, ChevronsUpDown, Plus } from 'lucide-react'
import { motion } from 'motion/react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogoMark } from '@/components/brand'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
} from '@/components/ui/menu'
import { cn } from '@/lib/utils'
import { CLIENT_NAV, FIRM_NAV, SETTINGS_NAV, type NavItem } from './nav-items'

export interface ShellEntity {
  id: string
  name: string
  currency: string
  suggestions: number
  exceptions: number
}

export interface SidebarProps {
  workspace: { name: string; slug: string; plan: string; isDemo: boolean }
  entities: ShellEntity[]
  isCollapsed: boolean
  onToggleCollapsed?: () => void
}

export function Sidebar({ workspace, entities, isCollapsed, onToggleCollapsed }: SidebarProps) {
  const pathname = usePathname()
  const base = `/w/${workspace.slug}`
  const currentId = /\/c\/([0-9a-f-]{36})/.exec(pathname)?.[1]
  const current = entities.find((e) => e.id === currentId) ?? entities[0]
  const clientBase = current ? `${base}/c/${current.id}` : null

  const isActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)

  return (
    <nav aria-label="Main" className="bg-ink-950 flex h-full flex-col text-slate-300">
      <div
        className={cn('flex h-14 items-center gap-2.5 px-4', isCollapsed && 'justify-center px-0')}
      >
        <LogoMark className="size-7 shrink-0" />
        {!isCollapsed && (
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-semibold text-white">
              {workspace.name}
            </span>
            <span className="block text-[11px] text-slate-500 capitalize">
              {workspace.isDemo ? 'Demo' : workspace.plan} plan
            </span>
          </span>
        )}
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-2.5 py-3">
        <ul className="space-y-0.5">
          {FIRM_NAV.map((item) => (
            <NavLink
              key={item.label}
              item={item}
              href={base + item.path}
              isActive={isActive(base + item.path, item.path === '')}
              isCollapsed={isCollapsed}
            />
          ))}
        </ul>

        {current && clientBase && (
          <div>
            {!isCollapsed && <ClientSwitcher base={base} current={current} entities={entities} />}
            <ul className="mt-1 space-y-0.5">
              {CLIENT_NAV.map((item) => (
                <NavLink
                  key={item.label}
                  item={item}
                  href={clientBase + item.path}
                  isActive={isActive(clientBase + item.path)}
                  count={item.countKey ? current[item.countKey] : undefined}
                  isCollapsed={isCollapsed}
                />
              ))}
            </ul>
          </div>
        )}

        <div>
          {!isCollapsed && (
            <p className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wide text-slate-500 uppercase">
              Firm
            </p>
          )}
          <ul className="space-y-0.5">
            {SETTINGS_NAV.map((item) => (
              <NavLink
                key={item.label}
                item={item}
                href={base + item.path}
                isActive={isActive(base + item.path)}
                isCollapsed={isCollapsed}
              />
            ))}
          </ul>
        </div>
      </div>

      {onToggleCollapsed && (
        <div className="border-t border-white/5 p-2.5">
          <button
            type="button"
            onClick={onToggleCollapsed}
            className={cn(
              'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-slate-500 transition-colors hover:bg-white/5 hover:text-slate-200',
              isCollapsed && 'justify-center px-0',
            )}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronsLeft
              className={cn(
                'size-4 transition-transform duration-200',
                isCollapsed && 'rotate-180',
              )}
            />
            {!isCollapsed && 'Collapse'}
          </button>
        </div>
      )}
    </nav>
  )
}

function ClientSwitcher({
  base,
  current,
  entities,
}: {
  base: string
  current: ShellEntity
  entities: ShellEntity[]
}) {
  const pathname = usePathname()
  const section = /\/c\/[0-9a-f-]{36}(\/[a-z]+)/.exec(pathname)?.[1] ?? '/reconcile'
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex w-full items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.06]"
        aria-label="Switch client"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[10.5px] font-medium tracking-wide text-slate-500 uppercase">
            Client
          </span>
          <span className="block truncate text-[13px] font-medium text-white">{current.name}</span>
        </span>
        <span className="money rounded bg-white/10 px-1.5 py-0.5 text-[10.5px] text-slate-300">
          {current.currency}
        </span>
        <ChevronsUpDown className="size-3.5 text-slate-500" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Clients</DropdownMenuLabel>
        {entities.map((e) => (
          <DropdownMenuItem key={e.id} asChild>
            <Link href={`${base}/c/${e.id}${section}`}>
              <span className="flex-1 truncate">{e.name}</span>
              {e.exceptions > 0 && (
                <span className="tabular text-[11px] text-amber-600">{e.exceptions}</span>
              )}
              {e.id === current.id && <Check className="text-accent!" />}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={`${base}/clients`}>
            <Plus /> Manage clients
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function NavLink({
  item,
  href,
  isActive,
  count,
  isCollapsed,
}: {
  item: NavItem
  href: string
  isActive: boolean
  count?: number
  isCollapsed: boolean
}) {
  const Icon = item.icon
  const link = (
    <Link
      href={href}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'group relative flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13.5px] font-medium transition-colors',
        isActive ? 'text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100',
        isCollapsed && 'justify-center px-0',
      )}
    >
      {isActive && (
        <motion.span
          layoutId="sidebar-active"
          className="absolute inset-0 rounded-md bg-white/[0.08] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]"
          transition={{ type: 'spring', bounce: 0.12, duration: 0.4 }}
        />
      )}
      {isActive && !isCollapsed && (
        <span className="bg-ledger-400 absolute top-2 bottom-2 -left-2.5 w-[3px] rounded-r" />
      )}
      <Icon
        className={cn(
          'relative size-[17px] shrink-0 transition-colors',
          isActive ? 'text-ledger-300' : 'text-slate-500 group-hover:text-slate-300',
        )}
      />
      {!isCollapsed && <span className="relative truncate">{item.label}</span>}
      {!isCollapsed && count !== undefined && count > 0 && (
        <span
          className={cn(
            'tabular relative ml-auto rounded-full px-1.5 text-[11px]',
            item.countKey === 'exceptions'
              ? 'bg-amber-500/20 text-amber-200'
              : 'bg-white/10 text-slate-300',
          )}
        >
          {count}
        </span>
      )}
    </Link>
  )
  return (
    <li>
      {isCollapsed ? (
        <Tooltip content={item.label} side="right">
          {link}
        </Tooltip>
      ) : (
        link
      )}
    </li>
  )
}
