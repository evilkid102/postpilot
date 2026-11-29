'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { fail, ok, toActionError, type ActionResult } from '@/lib/actions/result'
import { clientIp, limiters } from '@/lib/rate-limit'
import { createClient } from '@/lib/supabase/server'
import { portalCommentSchema, portalDecisionSchema } from '@/lib/validation'

const tokenSchema = z
  .string()
  .min(16)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/)

/** Public endpoints: the token is the credential; the database checks it on every call. */
async function guarded<T>(
  token: string,
  name: string,
  fn: (token: string) => Promise<ActionResult<T>>,
) {
  try {
    if (!limiters.portal.check(`portal:${await clientIp()}`).allowed)
      return fail('rate_limited', 'Too many requests. Wait a minute and try again.')
    const parsed = tokenSchema.safeParse(token)
    if (!parsed.success) return fail('forbidden', 'This review link is invalid or has expired.')
    return await fn(parsed.data)
  } catch (err) {
    return toActionError(err, name)
  }
}

export async function decide(token: string, input: unknown) {
  return guarded(token, 'portal.decide', async (t) => {
    const values = portalDecisionSchema.parse(input)
    if (!values.approve && !values.comment)
      return fail('validation', 'Tell the team what to change.', {
        comment: 'Tell the team what to change.',
      })
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('portal_decide', {
      p_token: t,
      p_post: values.postId,
      p_revision: values.revision,
      p_approve: values.approve,
      p_name: values.name,
      p_comment: values.comment,
    })
    if (error) throw error
    revalidatePath(`/review/${t}`)
    return ok({ status: data })
  })
}

export async function comment(token: string, input: unknown) {
  return guarded(token, 'portal.comment', async (t) => {
    const values = portalCommentSchema.parse(input)
    const supabase = await createClient()
    const { error } = await supabase.rpc('portal_comment', {
      p_token: t,
      p_post: values.postId,
      p_name: values.name,
      p_body: values.body,
    })
    if (error) throw error
    revalidatePath(`/review/${t}`)
    return ok()
  })
}
