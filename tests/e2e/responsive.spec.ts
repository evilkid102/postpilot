import { expect, test, type Page } from '@playwright/test'
import { DEMO, signIn } from './helpers'

const overflows = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)

test('public pages, the client portal and app pages fit a phone screen', async ({ page }) => {
  for (const path of ['/', '/pricing', '/login', '/review/demo-client-review-blue-fern-cafe']) {
    await page.goto(path)
    expect(await overflows(page), `${path} overflows`).toBe(false)
  }
  await signIn(page, DEMO.email, DEMO.password)
  await page.waitForURL(/\/w\/demo/)
  for (const sub of [
    '',
    '/calendar',
    '/posts',
    '/approvals',
    '/analytics',
    '/publishing',
    '/brands',
  ]) {
    await page.goto(`/w/demo${sub}`)
    expect(await overflows(page), `${sub || 'overview'} overflows`).toBe(false)
  }
  // The calendar becomes an agenda list on phones.
  await page.goto('/w/demo/calendar')
  await expect(
    page.getByRole('link', { name: /Winter routine|Founder note|Bring a friend/ }).first(),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('link', { name: /^Posts$/ }).click()
  await expect(page).toHaveURL(/\/posts$/)
})
