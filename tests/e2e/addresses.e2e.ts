import { expect, test } from '@playwright/test'

// ST-09 (FR-09) and ST-11 (FR-09 AC-09.3). A QR code holds one of these addresses.
test.describe('QR codes', () => {
  test('the code of a room opens it and makes it the current room', async ({ page }) => {
    await page.goto('/prado/room/12')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Velázquez and the Court')
    await expect(page.locator('.room-guide').getByRole('status')).toHaveText(/You are here/)
    await expect(page.getByRole('navigation', { name: 'Your visit' })).toContainText('12')
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('musea:visit:prado')!))
    expect(saved.currentRoomId).toBe('12')
  })

  test('a room opened with a link inside the app is not the current room', async ({ page }) => {
    await page.goto('/prado/room/12')
    await page.locator('.ways a').first().click()
    await expect(page.getByRole('button', { name: /I am here/ })).toBeVisible()
  })

  test('the code of an artwork opens it', async ({ page }) => {
    await page.goto('/prado/work/P001174')
    await expect(page.getByRole('heading', { level: 1, name: 'Las Meninas' })).toBeVisible()
  })

  test('the code of a room with a slash at the end also works', async ({ page }) => {
    await page.goto('/prado/room/12/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Velázquez and the Court')
  })
})

test.describe('addresses that do not exist', () => {
  for (const [path, title, way] of [
    ['/louvre', 'We do not have this museum', 'Go to the start'],
    ['/prado/room/999', 'There is no room 999 here', 'Open the plan'],
    ['/prado/work/P999999', 'There is no artwork P999999 here', 'Open the plan'],
    ['/prado/shop', 'This page does not exist', 'Open the plan'],
    ['/prado/room/12/extra', 'This page does not exist', 'Open the plan'],
  ] as const) {
    test(`${path} says so and has a way out`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
      await page.getByRole('link', { name: way }).click()
      await expect(page).toHaveURL(/\/prado$/)
      await expect(page.getByRole('heading', { level: 1, name: 'Museo del Prado' })).toBeVisible()
    })
  }
})
