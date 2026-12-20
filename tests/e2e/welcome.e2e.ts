import { expect, test } from '@playwright/test'
import { openWelcome, startRoute, tourTo } from './helpers.ts'

// ST-01 (FR-01) and ST-12 (FR-11).
test.describe('direct entry', () => {
  test('the root address goes to the only published museum', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/prado$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Museo del Prado' })).toBeVisible()
    await expect(page.getByText('Student project, not affiliated with the museum.')).toBeVisible()
  })

  test('the address of the museum opens its welcome with no step between, and three ways in', async ({ page }) => {
    await page.goto('/prado')
    await expect(page).toHaveURL(/\/prado$/)
    await expect(page.getByText('Audio guide by Musea')).toBeVisible()
    const actions = page.locator('.welcome-actions')
    await expect(actions.getByRole('button', { name: 'Start a guided tour' })).toBeVisible()
    await expect(actions.getByRole('link', { name: 'See the plan' })).toBeVisible()
    await expect(actions.getByRole('button', { name: 'Scan a QR code' })).toBeVisible()
    await expect(actions.locator('.button-main')).toHaveCount(1)
  })

  test('the guided tour asks one thing on each screen, and the back button goes one step back', async ({ page }) => {
    await openWelcome(page)
    await page.getByRole('button', { name: 'Start a guided tour' }).click()
    await expect(page).toHaveURL(/\?tour=time$/)
    await expect(page.getByRole('heading', { level: 1, name: 'How much time do you have?' })).toBeFocused()
    await page.getByRole('button', { name: '30 min' }).click()
    await expect(page).toHaveURL(/\?tour=interest&minutes=30$/)
    await expect(page.getByRole('button', { name: /^Curiosities/ })).toContainText('Hidden details')
    await page.getByRole('button', { name: /^Curiosities/ }).click()
    await expect(page).toHaveURL(/\?tour=route&minutes=30$/)
    await expect(page.getByRole('heading', { level: 1, name: '30 minutes: Curiosities' })).toBeVisible()
    await expect(page.locator('.tour-summary')).toHaveText(/^\d+ stops?, \d+ artworks?, about \d+ min$/)

    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page.getByRole('button', { name: /^Curiosities/ })).toHaveAttribute('aria-pressed', 'true')
    await page.goBack()
    await expect(page.getByRole('button', { name: '30 min' })).toHaveAttribute('aria-pressed', 'true')
    await page.goBack()
    await expect(page).toHaveURL(/\/prado$/)
  })

  test('a step opened from outside goes back to the step before it, inside the guide', async ({ page }) => {
    await page.goto('/prado?tour=interest&minutes=30')
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page).toHaveURL(/\/prado\?tour=time$/)
    await expect(page.getByRole('button', { name: '30 min' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('a reload keeps the time chosen, and a later step without it starts again from the time', async ({ page }) => {
    await openWelcome(page)
    await page.getByRole('button', { name: 'Start a guided tour' }).click()
    await page.getByRole('button', { name: '30 min' }).click()
    await page.reload()
    await page.getByRole('button', { name: /^Highlights/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: '30 minutes: Highlights' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: '30 minutes: Highlights' })).toBeVisible()

    await page.goto('/prado?tour=route')
    await expect(page).toHaveURL(/\/prado\?tour=time$/)
    await expect(page.getByRole('heading', { level: 1, name: 'How much time do you have?' })).toBeVisible()
  })

  test('time and interest change the route of the summary', async ({ page }) => {
    await tourTo(page, 30)
    const strip = page.locator('.strip li')
    const short = await strip.count()
    await tourTo(page, 90)
    await expect.poll(() => strip.count()).toBeGreaterThan(short)

    const highlights = await strip.locator('img').evaluateAll((images) => images.map((image) => image.getAttribute('alt')))
    await tourTo(page, 90, 'Curiosities')
    await expect
      .poll(() => strip.locator('img').evaluateAll((images) => images.map((image) => image.getAttribute('alt'))))
      .not.toEqual(highlights)
  })

  test('a route that has started is the first thing to continue', async ({ page }) => {
    await startRoute(page, 30)
    await page.goto('/prado')
    await expect(page.locator('.welcome-actions .button-main')).toHaveText('Continue my route')
    await page.getByRole('link', { name: 'Continue my route' }).click()
    await expect(page.getByRole('region', { name: 'Plan' })).toBeInViewport()
  })

  test('"See the plan" opens the plan without choosing anything', async ({ page }) => {
    await openWelcome(page)
    await page.getByRole('link', { name: 'See the plan' }).click()
    await expect(page).toHaveURL(/\/prado#plan$/)
    await expect(page.getByRole('region', { name: 'Plan' })).toBeInViewport()
    await expect(page.getByRole('navigation', { name: 'Your visit' })).toHaveCount(0)
  })

  test('without a camera, the scanner opens a room by its number', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true })
    })
    await openWelcome(page)
    await page.getByRole('button', { name: 'Scan a QR code' }).click()
    const scanner = page.getByRole('dialog', { name: 'Scan a QR code' })
    await expect(scanner).toContainText('the camera of your phone')
    await scanner.getByLabel('Number of the room').fill('999')
    await scanner.getByRole('button', { name: 'Open' }).click()
    await expect(scanner.getByRole('alert')).toHaveText('There is no room 999 in the guide.')
    await scanner.getByLabel('Number of the room').fill('12')
    await scanner.getByRole('button', { name: 'Open' }).click()
    await expect(page).toHaveURL(/\/prado\/room\/12$/)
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
