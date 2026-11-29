import { expect, test } from '@playwright/test'
import { signUpWithWorkspace, uniqueEmail } from './helpers'

/**
 * The core business flow, end to end: an agency adds a client, drafts a post, sends it for
 * approval, the client approves through the no-login portal, and the agency publishes it.
 */
test('agency drafts a post and the client approves it through a review link', async ({
  page,
  browser,
}) => {
  const slug = await signUpWithWorkspace(page, {
    email: uniqueEmail('agency'),
    password: 'correct-horse-battery',
    workspace: 'Pilot Agency',
  })

  // Add a client brand.
  await page.goto(`/w/${slug}/brands`)
  await page.getByRole('button', { name: 'Add client' }).first().click()
  await page.getByLabel('Client name').fill('Harbour Bakery')
  await page.getByRole('dialog').getByRole('button', { name: 'Add client' }).click()
  await expect(page.getByRole('main').getByRole('link', { name: 'Harbour Bakery' })).toBeVisible()

  // Draft a post; X's 280-character limit is checked live.
  await page.goto(`/w/${slug}/posts/new`)
  await page.getByLabel('Working title').fill('Sourdough Saturday')
  await page.getByRole('button', { name: 'X', exact: true }).click()
  await page.getByLabel('Caption').fill('a'.repeat(300))
  await expect(page.getByText('X allows 280 characters (20 over).')).toBeVisible()
  await page
    .getByLabel('Caption')
    .fill(
      'Fresh sourdough every Saturday from 7am. First 20 loaves come with free starter. #sourdough',
    )
  await expect(page.getByText(/X allows 280/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Create draft' }).click()
  await expect(page).toHaveURL(/\/posts\/[0-9a-f-]{36}$/)
  const postUrl = page.url()

  // Send it for approval.
  await page.getByRole('button', { name: 'Submit for approval' }).click()
  await expect(page.getByText('With client').first()).toBeVisible()

  // Create a review link for the client.
  await page.goto(`/w/${slug}/brands`)
  await page.getByRole('button', { name: /Review links/ }).click()
  await page.getByLabel('Who is it for?').fill('Sam (owner)')
  await page.getByRole('button', { name: 'Create link' }).click()
  const reviewUrl = await page.getByLabel('New review link').inputValue()
  expect(reviewUrl).toMatch(/\/review\/[0-9a-f]{48}$/)

  // The client opens it in a separate browser with no session.
  const clientContext = await browser.newContext()
  const client = await clientContext.newPage()
  await client.goto(reviewUrl)
  await expect(client.getByRole('heading', { name: 'Sourdough Saturday' })).toBeVisible()
  await client.getByRole('button', { name: 'Approve' }).click()
  await expect(client.getByText('Add your name at the top first.')).toBeVisible()
  await client.getByLabel('Your name').fill('Sam Rivera')
  await client.getByRole('button', { name: 'Approve' }).click()
  await expect(client.getByText('Nothing waiting for you')).toBeVisible()
  await clientContext.close()

  // Back in the agency: approved, attributed, and publishable.
  await page.goto(postUrl)
  await expect(page.getByText('Approved').first()).toBeVisible()
  await expect(page.getByText('Sam Rivera (client)')).toBeVisible()
  await page.getByRole('button', { name: 'Mark as published' }).click()
  await page.getByLabel('Link to the live post (optional)').fill('https://example.com/p/sourdough')
  await page.getByRole('button', { name: 'Mark published' }).click()
  await expect(page.getByRole('link', { name: /View live post/ })).toBeVisible()
  await expect(page.getByLabel('Caption')).toBeDisabled()
})

test('a brief becomes a set of drafts on the calendar (Demo AI without an API key)', async ({
  page,
}) => {
  const slug = await signUpWithWorkspace(page, {
    email: uniqueEmail('brief'),
    password: 'correct-horse-battery',
    workspace: 'Brief Studio',
  })
  await page.goto(`/w/${slug}/brands?new=1`)
  await page.getByLabel('Client name').fill('Corner Florist')
  await page.getByRole('dialog').getByRole('button', { name: 'Add client' }).click()
  await expect(page.getByRole('main').getByRole('link', { name: 'Corner Florist' })).toBeVisible()

  await page.goto(`/w/${slug}/calendar?brief=1`)
  await page
    .getByLabel('Campaign brief')
    .fill(
      'Mother’s Day bouquets are available to pre-order now. Free delivery within 5 km. Orders close Friday.',
    )
  await page.getByLabel('Posts', { exact: true }).fill('3')
  await page.getByRole('button', { name: 'Generate drafts' }).click()
  await expect(page.getByText(/3 drafts added to the calendar/)).toBeVisible()

  await page.goto(`/w/${slug}/posts?status=draft`)
  await expect(page.getByRole('row')).toHaveCount(4) // header + 3 drafts
})

test('the client portal rejects unknown links without revealing anything', async ({ page }) => {
  await page.goto('/review/this-is-not-a-real-token-0000')
  await expect(page.getByRole('heading', { name: 'This review link isn’t active' })).toBeVisible()
})
