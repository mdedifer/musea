import { expect, test, type Locator, type Page } from '@playwright/test'

// ST-10 (FR-10).
async function search(page: Page, text: string) {
  const dialog = page.getByRole('dialog', { name: 'Search Museo del Prado' })
  if (!(await dialog.isVisible())) await page.getByRole('button', { name: 'Search' }).click()
  await dialog.getByLabel('Search a room, an artwork or an artist').fill(text)
  return dialog
}

/** One group of results: Rooms, Artworks or Artists. */
const group = (dialog: Locator, title: string) => dialog.locator('section').filter({ has: dialog.page().getByRole('heading', { name: title }) })

test.describe('search', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/prado')
  })

  test('finds a room by its number, first', async ({ page }) => {
    const dialog = await search(page, '12')
    await expect(group(dialog, 'Rooms').getByRole('link').first()).toContainText('12')
    await group(dialog, 'Rooms').getByRole('link').first().click()
    await expect(page).toHaveURL(/\/prado\/room\/12$/)
  })

  test('finds an artwork by part of its title', async ({ page }) => {
    const dialog = await search(page, 'menin')
    const result = group(dialog, 'Artworks').getByRole('link', { name: /Las Meninas/ })
    await result.click()
    await expect(page.getByRole('heading', { level: 1, name: 'Las Meninas' })).toBeVisible()
  })

  test('finds an artist by part of the name, without accents or capitals', async ({ page }) => {
    for (const text of ['velazquez', 'VELÁZQUEZ', 'velázq']) {
      const dialog = await search(page, text)
      await expect(group(dialog, 'Artists')).toContainText('Diego Velázquez')
    }
    const dialog = await search(page, 'velazquez')
    await dialog.getByRole('button', { name: /Diego Velázquez/ }).click()
    await expect(group(dialog, 'Artworks').getByRole('link', { name: /Las Meninas/ })).toBeVisible()
  })

  test('says when it finds nothing', async ({ page }) => {
    const dialog = await search(page, 'zzzqqq')
    await expect(dialog.getByRole('status')).toHaveText('Nothing found for “zzzqqq”. Try fewer letters.')
  })
})
