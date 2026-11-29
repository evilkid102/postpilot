'use client'

import { formatRelativeTime } from '@/lib/shared'
import {
  createColumnHelper,
  createSortedRowModel,
  flexRender,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ArrowUpDown, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { BrandDot, ChannelChips, StatusBadge } from '@/components/posts/post-bits'
import { LocalTime } from '@/components/ui/local-time'
import { STATUS_ORDER } from '@/lib/posts/status'
import type { PostChannel, PostStatus } from '@/lib/supabase/types'

export interface PostRow {
  id: string
  title: string
  caption: string
  status: PostStatus
  channels: PostChannel[]
  scheduledAt: string | null
  updatedAt: string
  brandName: string
  brandColor: string
  aiGenerated: boolean
}

// Module scope keeps features stable across renders (required by TanStack Table v9).
const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns,
})
const col = createColumnHelper<typeof features, PostRow>()

export function PostsTable({ slug, rows }: { slug: string; rows: PostRow[] }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'scheduledAt', desc: false }])
  const columns = useMemo(
    () =>
      col.columns([
        col.accessor('title', {
          header: 'Post',
          cell: ({ row }) => (
            <Link href={`/w/${slug}/posts/${row.original.id}`} className="group block min-w-56">
              <span className="flex items-center gap-1.5 font-medium group-hover:underline">
                {row.original.title}
                {row.original.aiGenerated && (
                  <Sparkles className="text-muted-foreground size-3" aria-label="Drafted with AI" />
                )}
              </span>
              <span className="text-muted-foreground line-clamp-1 text-[12px]">
                {row.original.caption || 'No caption yet'}
              </span>
            </Link>
          ),
        }),
        col.accessor('brandName', {
          header: 'Client',
          cell: ({ row }) => (
            <span className="flex items-center gap-2 whitespace-nowrap">
              <BrandDot color={row.original.brandColor} /> {row.original.brandName}
            </span>
          ),
        }),
        col.accessor((r) => STATUS_ORDER.indexOf(r.status), {
          id: 'status',
          header: 'Status',
          cell: ({ row }) => <StatusBadge status={row.original.status} />,
        }),
        col.accessor('channels', {
          header: 'Channels',
          enableSorting: false,
          cell: (i) => <ChannelChips channels={i.getValue()} />,
        }),
        col.accessor((r) => r.scheduledAt ?? '9999', {
          id: 'scheduledAt',
          header: 'Scheduled',
          cell: ({ row }) =>
            row.original.scheduledAt ? (
              <LocalTime iso={row.original.scheduledAt} className="whitespace-nowrap" />
            ) : (
              <span className="text-muted-foreground">Unscheduled</span>
            ),
        }),
        col.accessor('updatedAt', {
          header: 'Updated',
          cell: (i) => (
            <span className="text-muted-foreground whitespace-nowrap">
              {formatRelativeTime(i.getValue())}
            </span>
          ),
        }),
      ]),
    [slug],
  )
  const table = useTable({
    features,
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
  })

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13.5px]">
        <thead className="bg-surface-muted/50">
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((h) => {
                const sorted = h.column.getIsSorted()
                return (
                  <th
                    key={h.id}
                    scope="col"
                    aria-sort={
                      sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'
                    }
                    className="text-muted-foreground px-4 py-2.5 text-left text-[12px] font-medium"
                  >
                    {h.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={h.column.getToggleSortingHandler()}
                        className="hover:text-foreground inline-flex items-center gap-1"
                      >
                        {flexRender(h.column.columnDef.header, h.getContext())}
                        {sorted === 'asc' ? (
                          <ArrowUp className="size-3" />
                        ) : sorted === 'desc' ? (
                          <ArrowDown className="size-3" />
                        ) : (
                          <ArrowUpDown className="size-3 opacity-40" />
                        )}
                      </button>
                    ) : (
                      flexRender(h.column.columnDef.header, h.getContext())
                    )}
                  </th>
                )
              })}
            </tr>
          ))}
        </thead>
        <tbody className="divide-border divide-y">
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="hover:bg-surface-muted/40 transition-colors">
              {row.getAllCells().map((cell) => (
                <td key={cell.id} className="px-4 py-3 align-top">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
