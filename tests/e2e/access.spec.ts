import { expect, test } from '@playwright/test'
import { DEMO, MEMBER, latestEmailText, signIn, signUpWithWorkspace, uniqueEmail } from './helpers'

test.describe('auth, roles and isolation', () => {
  test('signup validates input and wrong passwords get a generic error', async ({ page }) => {
    await page.goto('/signup')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByText('Enter your name')).toBeVisible()
    await signIn(page, DEMO.email, 'definitely-wrong')
    await expect(
      page.getByRole('alert').filter({ hasText: 'Incorrect email or password.' }),
    ).toBeVisible()
  })

  test('the demo agency can be explored', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('button', { name: 'Explore the live demo' }).click()
    await expect(page.getByText('You’re exploring a shared demo agency')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Needs attention' })).toBeVisible()
    await page.getByRole('link', { name: 'Approvals' }).click()
    await expect(page.getByRole('heading', { name: 'Waiting on clients' })).toBeVisible()
    await page.getByRole('link', { name: 'Analytics' }).click()
    await expect(page.getByRole('heading', { name: 'Impressions per day' })).toBeVisible()
  })

  test('members can work on posts but not manage brands, publishing, team or settings', async ({
    page,
  }) => {
    await signIn(page, MEMBER.email, MEMBER.password)
    await page.waitForURL(/\/w\/demo/)
    await page.goto('/w/demo/brands')
    await expect(page.getByRole('button', { name: 'Add client' })).toHaveCount(0)
    await page.goto('/w/demo/publishing')
    await expect(page.getByRole('button', { name: 'Connect webhook' })).toHaveCount(0)
    await page.goto('/w/demo/team')
    await expect(page.getByRole('button', { name: 'Invite teammate' })).toHaveCount(0)
    await page.goto('/w/demo/settings')
    await expect(page.getByRole('button', { name: 'Delete workspace' })).toHaveCount(0)
  })

  test('outsiders get a 404 for another agency', async ({ page }) => {
    await signUpWithWorkspace(page, {
      email: uniqueEmail('outsider'),
      password: 'correct-horse-battery',
      workspace: 'Outsider',
    })
    expect((await page.goto('/w/demo'))?.status()).toBe(404)
    expect((await page.goto('/w/demo/calendar'))?.status()).toBe(404)
    expect((await page.goto('/admin'))?.status()).toBe(404)
  })

  test('password recovery works from the emailed link', async ({ page }) => {
    const email = uniqueEmail('reset')
    await signUpWithWorkspace(page, {
      email,
      password: 'original-password-1',
      workspace: 'Reset Social',
    })
    await page.getByRole('button', { name: 'Account menu' }).click()
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await page.goto('/forgot-password')
    await page.getByLabel('Email').fill(email)
    await page.getByRole('button', { name: 'Send reset link' }).click()
    await expect(page.getByText('Check your email')).toBeVisible()
    const link = /https?:\/\/[^\s)"]+\/auth\/v1\/verify[^\s)"]+/.exec(
      await latestEmailText(email),
    )?.[0]
    expect(link).toBeTruthy()
    await page.goto(link!.replace(/&amp;/g, '&'))
    await page.getByLabel('New password').fill('brand-new-password-2')
    await page.getByLabel('Confirm password').fill('brand-new-password-2')
    await page.getByRole('button', { name: 'Update password' }).click()
    await expect(page).toHaveURL(/\/w\//)
  })
})
