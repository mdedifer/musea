import { expect, test } from '@playwright/test'
import { openWelcome } from './helpers.ts'

// ST-01 (FR-01) and ST-12 (FR-11).
test.describe('direct entry', () => {
  test('the root address goes to the only published museum', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/prado$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Museo del Prado' })).toBeVisible()
    await expect(page.getByText('Student project, not affiliated with the museum.')).toBeVisible()
  })

  test('the address of the museum opens its welcome with no step between', async ({ page }) => {
    await page.goto('/prado')
    await expect(page).toHaveURL(/\/prado$/)
    await expect(page.getByRole('group', { name: 'Your time' })).toBeVisible()
    await expect(page.getByRole('group', { name: 'Your interest' })).toBeVisible()
    await expect(page.getByRole('radio', { name: 'Highlights' })).toBeChecked()
  })

  test('time and interest change the route that the welcome proposes', async ({ page }) => {
    await openWelcome(page)
    const summary = page.locator('.strip [role="status"]')
    const strip = page.locator('.strip li')
    await page.getByRole('radio', { name: '30 min' }).check()
    const short = await strip.count()
    await page.getByRole('radio', { name: '90 min' }).check()
    await expect.poll(() => strip.count()).toBeGreaterThan(short)
    await expect(summary).toContainText(/\d+ artworks?, \d+ min of walk/)

    const highlights = await strip.locator('img').evaluateAll((images) => images.map((image) => image.getAttribute('alt')))
    await page.getByRole('radio', { name: 'Curiosities' }).check()
    await expect
      .poll(() => strip.locator('img').evaluateAll((images) => images.map((image) => image.getAttribute('alt'))))
      .not.toEqual(highlights)
  })

  test('"Just the plan" opens the plan without choosing anything', async ({ page }) => {
    await openWelcome(page)
    await page.getByRole('link', { name: 'Just the plan' }).click()
    await expect(page).toHaveURL(/\/prado#plan$/)
    await expect(page.getByRole('region', { name: 'Plan' })).toBeInViewport()
    await expect(page.getByRole('navigation', { name: 'Your visit' })).toHaveCount(0)
  })
})

test.describe('a hidden museum', () => {
  test('opens only by its own address, with the same code as the Prado', async ({ page }) => {
    await page.goto('/demo')
    await expect(page.getByRole('heading', { level: 1, name: 'Demo Museum' })).toBeVisible()
    await expect(page.getByText('Fictional plan.')).toBeVisible()
    await page.locator('.room-list').getByRole('link', { name: /Demo room 2/ }).click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Demo room 2')
    await page.getByRole('link', { name: /Demo artwork 2/ }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: 'Demo artwork 2' })).toBeVisible()
  })

  test('is not where the root address goes', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/prado$/)
  })
})
