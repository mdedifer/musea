import { expect, test } from '@playwright/test'
import { exported, withoutWebGL } from './helpers.ts'

// ST-04 (FR-04) and ST-14 (FR-14), in room 12 of the Prado.
const prado = exported('prado')
const room12 = prado.artworks.filter(({ roomId }) => roomId === '12')

test.describe('room screen', () => {
  test('has its explanation and every artwork of the room, and each one opens', async ({ page }) => {
    await page.goto('/prado/room/12')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Velázquez and the Court')
    await expect(page.locator('.room-guide .lead')).toContainText('This large room is the heart of the museum.')
    await page.getByText('Read more about this room').click()
    await expect(page.locator('.room-guide .more .prose')).toBeVisible()

    const walls = page.getByRole('heading', { name: 'On the walls' }).locator('..')
    const links = walls.locator('a.hung')
    await expect(links).toHaveCount(room12.length)
    expect((await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')))).sort()).toEqual(
      room12.map(({ id }) => `/prado/work/${id}`).sort(),
    )
    await links.filter({ hasText: 'Las Meninas' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Las Meninas' })).toBeVisible()
  })
})

test.describe('room in 3D', () => {
  test.slow()

  test('shows every artwork, says that the place is approximate, and opens an artwork', async ({ page }) => {
    await page.goto('/prado/room/12')
    const view = page.getByRole('region', { name: 'The room in 3D' })
    await expect(view.locator('.room-canvas canvas')).toBeVisible({ timeout: 20_000 })
    await expect(view).toContainText('Their place on the wall is approximate.')

    const seen = new Set<string>()
    for (let step = 0; step < room12.length; step++) {
      await view.getByRole('button', { name: 'Next artwork' }).click()
      seen.add((await view.locator('[role="status"] b').textContent())!)
    }
    expect([...seen].sort()).toEqual(room12.map(({ title }) => title).sort())

    await view.getByRole('button', { name: 'Next artwork' }).click()
    await expect(view.locator('[role="status"]')).toContainText('Walk around the room')
    await view.getByRole('button', { name: 'Next artwork' }).click()
    const first = (await view.locator('[role="status"] b').textContent())!
    await view.getByRole('link', { name: /Open its story/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: first })).toBeVisible()
  })

  test('a tap on the artwork in front opens it', async ({ page }) => {
    await page.goto('/prado/room/12')
    const canvas = page.locator('.room-canvas canvas')
    await expect(canvas).toBeVisible({ timeout: 20_000 })
    // The room opens in front of its first artwork, in the middle of the view.
    let before = await canvas.screenshot()
    for (let same = 0; same < 3; ) {
      await page.waitForTimeout(300)
      const after = await canvas.screenshot()
      same = after.equals(before) ? same + 1 : 0
      before = after
    }
    const box = (await canvas.boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page).toHaveURL(new RegExp(`/prado/work/${room12[0].id}$`))
  })

  test('without WebGL, the list of the room still works', async ({ page }) => {
    await withoutWebGL(page)
    await page.goto('/prado/room/12')
    await expect(page.getByRole('heading', { name: 'On the walls' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'The room in 3D' })).toHaveCount(0)
    await page.locator('a.hung').first().click()
    await expect(page).toHaveURL(/\/prado\/work\//)
  })
})
