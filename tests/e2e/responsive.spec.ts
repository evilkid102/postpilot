import { expect, test } from '@playwright/test'
import { DEMO, signIn } from './helpers'

test('public and app pages fit a phone screen', async ({ page }) => {
  for (const path of ['/', '/pricing', '/login']) {
    await page.goto(path)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
      `${path} overflows`,
    ).toBe(false)
  }
  await signIn(page, DEMO.email, DEMO.password)
  await page.waitForURL(/\/w\/demo/)
  const clientLink = page.getByRole('link', { name: /Blue Fern Café/ }).first()
  const href = (await clientLink.getAttribute('href'))!.replace(/\/reconcile$/, '')
  for (const sub of ['/reconcile', '/invoices', '/transactions', '/exceptions', '/reports']) {
    await page.goto(href + sub)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
      `${sub} overflows`,
    ).toBe(false)
  }
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('link', { name: /^Invoices$/ }).click()
  await expect(page).toHaveURL(/\/invoices$/)
})
