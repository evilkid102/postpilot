'use client'

import { Sparkles } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { FormError } from '@/app/(auth)/form-parts'
import { BrandDot, ChannelPicker } from '@/components/posts/post-bits'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field, Input, Textarea } from '@/components/ui/input'
import { Select } from '@/components/ui/menu'
import { dayKey } from '@/lib/posts/calendar'
import type { PostChannel } from '@/lib/supabase/types'
import { generateDrafts } from '../posts/actions'

export interface BriefBrand {
  id: string
  name: string
  color: string
  defaultChannels: PostChannel[]
}

/** "Brief → a week of drafts". Drafts land on the calendar for the team to edit before review. */
export function BriefDialog({
  slug,
  brands,
  defaultBrandId,
  aiMode,
  openInitially,
}: {
  slug: string
  brands: BriefBrand[]
  defaultBrandId: string | null
  aiMode: 'live' | 'demo'
  openInitially: boolean
}) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(openInitially)
  const initial = brands.find((b) => b.id === defaultBrandId) ?? brands[0]
  const [brandId, setBrandId] = useState(initial?.id ?? '')
  const [brief, setBrief] = useState('')
  const [count, setCount] = useState(5)
  const [channels, setChannels] = useState<PostChannel[]>(initial?.defaultChannels ?? ['instagram'])
  const [startDate, setStartDate] = useState(() => dayKey(new Date(Date.now() + 86_400_000)))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErrors({})
    setFormError(null)
    startTransition(async () => {
      const result = await generateDrafts(slug, {
        brandId,
        brief,
        count,
        channels,
        startDate,
        tzOffsetMinutes: -new Date().getTimezoneOffset(),
      })
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {})
        setFormError(result.error)
        return
      }
      toast.success(
        `${result.data.count} drafts added to the calendar${result.data.mode === 'demo' ? ' (Demo AI: set ANTHROPIC_API_KEY for real drafting)' : ''}`,
      )
      setIsOpen(false)
      setBrief('')
      router.refresh()
    })
  }

  if (brands.length === 0) return null

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Sparkles /> Plan from a brief
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader
          title="Plan from a brief"
          description={
            aiMode === 'demo'
              ? 'Demo AI is active (no API key configured): drafts are assembled from your brief’s sentences.'
              : 'Claude drafts posts in the brand’s voice. Everything starts as a draft for your team to edit.'
          }
        />
        <FormError message={formError} />
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <Field label="Client" htmlFor="brief-brand" error={errors.brandId}>
              <Select
                id="brief-brand"
                value={brandId}
                onValueChange={(id) => {
                  setBrandId(id)
                  setChannels(brands.find((b) => b.id === id)?.defaultChannels ?? channels)
                }}
                options={brands.map((b) => ({
                  value: b.id,
                  label: (
                    <span className="flex items-center gap-2">
                      <BrandDot color={b.color} /> {b.name}
                    </span>
                  ),
                }))}
              />
            </Field>
            <Field label="Posts" htmlFor="brief-count" error={errors.count}>
              <Input
                id="brief-count"
                type="number"
                min={1}
                max={10}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              />
            </Field>
          </div>
          <Field
            label="Campaign brief"
            htmlFor="brief-text"
            error={errors.brief}
            hint="What’s happening, who it’s for, key details (dates, offers) and the goal."
          >
            <Textarea
              id="brief-text"
              rows={6}
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="We’re launching a winter menu on 5 December. Highlight the chai pancakes and the new maple latte. Goal: weekday breakfast bookings."
            />
          </Field>
          <Field label="Channels" htmlFor="brief-ch-instagram" error={errors.channels}>
            <ChannelPicker value={channels} onChange={setChannels} idPrefix="brief-ch" />
          </Field>
          <Field label="Start on" htmlFor="brief-start" error={errors.startDate}>
            <Input
              id="brief-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="max-w-48"
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isPending}>
              <Sparkles /> Generate drafts
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
