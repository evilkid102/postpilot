import { z } from 'zod'

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254)
const password = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(72, 'Use 72 characters or fewer')
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date')
const currency = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, 'Use a 3-letter currency code, e.g. USD')

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your name').max(120),
  email,
  password,
})
export const signInSchema = z.object({ email, password: z.string().min(1, 'Enter your password') })
export const forgotPasswordSchema = z.object({ email })
export const resetPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] })

const RESERVED_SLUGS = new Set(['demo', 'admin', 'api', 'app', 'new', 'settings', 'www'])
export const workspaceSchema = z.object({
  name: z.string().trim().min(2, 'Use at least 2 characters').max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/, '3–48 lowercase letters, numbers or dashes')
    .refine((s) => !RESERVED_SLUGS.has(s), 'That URL is reserved'),
})

export const inviteSchema = z.object({ email, role: z.enum(['admin', 'member']) })

export const entitySchema = z.object({
  name: z.string().trim().min(1, 'Enter a client name').max(120),
  currency,
  amountTolerance: z.coerce.number().min(0, 'Must be 0 or more').max(1000, 'Max 1,000'),
  amountTolerancePct: z.coerce.number().min(0).max(10, 'Max 10%'),
  daysBeforeInvoice: z.coerce.number().int().min(0).max(90),
  daysAfterDue: z.coerce.number().int().min(0).max(365),
})
export type EntityValues = z.infer<typeof entitySchema>

/** Money entered by people as decimal strings ("1,250.00") → minor units. */
export const moneyInput = z
  .string()
  .trim()
  .min(1, 'Enter an amount')
  .transform((s, ctx) => {
    const cleaned = s.replace(/[,\s$€£]/g, '')
    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
      ctx.addIssue({ code: 'custom', message: 'Use a positive amount like 1250.00' })
      return z.NEVER
    }
    return Math.round(Number(cleaned) * 100)
  })

const optionalMoney = z
  .string()
  .trim()
  .transform((s, ctx) => {
    if (!s) return null
    const cleaned = s.replace(/[,\s$€£]/g, '')
    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
      ctx.addIssue({ code: 'custom', message: 'Use an amount like 125.00' })
      return z.NEVER
    }
    return Math.round(Number(cleaned) * 100)
  })

export const invoiceSchema = z
  .object({
    kind: z.enum(['payable', 'receivable']),
    documentType: z.enum(['invoice', 'credit_note', 'receipt', 'statement', 'other']),
    supplier: z.string().trim().min(1, 'Enter the supplier or customer').max(160),
    invoiceNumber: z.string().trim().min(1, 'Enter the invoice number').max(80),
    invoiceDate: isoDate,
    dueDate: z.union([isoDate, z.literal('')]).transform((v) => v || null),
    currency,
    subtotal: optionalMoney,
    tax: optionalMoney,
    total: moneyInput.refine((n) => n > 0, 'Total must be more than 0'),
    notes: z.string().trim().max(2000).default(''),
  })
  .refine((v) => !v.dueDate || v.dueDate >= v.invoiceDate, {
    message: 'Due date is before the invoice date',
    path: ['dueDate'],
  })
  .refine((v) => v.subtotal === null || v.tax === null || v.subtotal + v.tax === v.total, {
    message: 'Subtotal + tax must equal the total',
    path: ['total'],
  })
export type InvoiceInput = z.input<typeof invoiceSchema>

export const exceptionResolutionSchema = z.object({
  exceptionId: z.string().uuid(),
  status: z.enum(['resolved', 'ignored', 'open']),
  note: z.string().trim().max(2000).default(''),
})

/** Turns a workspace name into a URL-safe slug suggestion. */
export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')
  return slug.length >= 3 ? slug : `${slug || 'firm'}-hq`
}
