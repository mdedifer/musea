import { expect, test, type Page } from '@playwright/test'
import { exported, withoutWebGL } from './helpers.ts'

// ST-02 (FR-02) and ST-03 (FR-03), on the plan under the welcome.
const prado = exported('prado')
const floorName = (floorId: string) => prado.floors.find(({ id }) => id === floorId)!.name

async function openPlan(page: Page) {
  await page.goto('/prado#plan')
  await expect(page.locator('.plan-canvas canvas')).toBeVisible({ timeout: 20_000 })
}

/** The plan renders on demand and moves its camera at the start: waits until the picture is still. */
async function settled(page: Page): Promise<Buffer> {
  const canvas = page.locator('.plan-canvas canvas')
  let before = await canvas.screenshot()
  let same = 0
  for (const end = Date.now() + 20_000; Date.now() < end; ) {
    await page.waitForTimeout(300)
    const after = await canvas.screenshot()
    same = after.equals(before) ? same + 1 : 0
    if (same === 3) return after
    before = after
  }
  throw new Error('The 3D plan does not stop moving')
}

test.describe('3D plan', () => {
  // A software GPU draws slowly.
  test.slow()
  test('draws every room of the floor, with the colours and the main artworks', async ({ page }) => {
    await openPlan(page)
    for (const floor of prado.floors) {
      await page.getByRole('group', { name: 'Floor' }).getByRole('button', { name: floor.name }).click()
      const rooms = prado.rooms.filter(({ floorId }) => floorId === floor.id)
      const labels = page.locator('.plan-labels .plan-room')
      await expect(labels).toHaveCount(rooms.length)
      expect((await labels.evaluateAll((spans) => spans.map((span) => span.dataset.label))).sort()).toEqual(
        rooms.map(({ id }) => id).sort(),
      )

      const legend = page.getByRole('list', { name: 'Colours and signs of the plan' })
      const collections = new Set(rooms.flatMap(({ collectionId }) => (collectionId ? [collectionId] : [])))
      for (const id of collections) {
        await expect(legend).toContainText(prado.collections.find((collection) => collection.id === id)!.name)
      }

      const mainRooms = new Set(
        prado.artworks
          .filter(({ priority, roomId }) => priority === 1 && rooms.some(({ id }) => id === roomId))
          .map(({ roomId }) => roomId),
      )
      for (const roomId of mainRooms) {
        await expect(page.locator(`.plan-room[data-label="${roomId}"] img[data-artwork]`)).toHaveCount(1)
      }
    }
  })

  test('turns, zooms and changes floor with its buttons', async ({ page }) => {
    await openPlan(page)
    const still = () => settled(page)
    for (const tool of ['Zoom in', 'Zoom out', 'Turn left', 'Turn right']) {
      const before = await still()
      await page.getByRole('button', { name: tool, exact: true }).click()
      expect((await still()).equals(before), `${tool} changes the view`).toBe(false)
    }
    const floors = page.getByRole('group', { name: 'Floor' })
    await floors.getByRole('button', { name: floorName('1') }).click()
    await expect(floors.getByRole('button', { name: floorName('1') })).toHaveAttribute('aria-pressed', 'true')
  })

  test('shows its notice about the age of the plan', async ({ page }) => {
    await openPlan(page)
    await expect(page.locator('.museum-foot')).toContainText('Schematic plan, based on the museum leaflet of January 2023')
  })

  test('a tap on a gallery opens it', async ({ page }) => {
    await openPlan(page)
    await settled(page)
    // The number of a room is in the middle of the room. Labels let the taps through to the plan.
    const label = page.locator('.plan-room[data-shown="full"][data-lit="true"]').first()
    const roomId = await label.getAttribute('data-label')
    const box = (await label.locator('b').boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page).toHaveURL(new RegExp(`/prado/room/${roomId}$`))
  })
})

test.describe('flat plan and list', () => {
  test('the flat plan opens a room with a tap', async ({ page }) => {
    await openPlan(page)
    await page.getByRole('button', { name: 'Flat plan' }).click()
    const room = page.locator('.flat-room').first()
    await room.dispatchEvent('click')
    await expect(page).toHaveURL(/\/prado\/room\/[^/]+$/)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  })

  test('the list has every gallery of the plan, by floor, and opens it', async ({ page }) => {
    await page.goto('/prado#plan')
    const list = page.locator('.room-list')
    for (const floor of prado.floors) {
      const galleries = prado.rooms.filter(({ floorId, kind }) => floorId === floor.id && kind === 'gallery')
      const section = list.getByRole('region', { name: floor.name })
      await expect(section.locator('ul.galleries > li')).toHaveCount(galleries.length)
      for (const room of galleries) {
        await expect(section.locator(`a[href="/prado/room/${room.id}"]`)).toHaveCount(1)
      }
    }
    await list.locator('a[href="/prado/room/12"]').click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Velázquez and the Court')
  })

  test('without the 3D code, the flat plan and the list still work', async ({ page }) => {
    await page.route('**/assets/Plan3D-*.js', (route) => route.abort())
    await page.goto('/prado#plan')
    await expect(page.getByText('The 3D plan could not start on this device. The flat plan has the same rooms.')).toBeVisible()
    await expect(page.locator('.flat-plan svg')).toBeVisible()
    await page.locator('.room-list a[href="/prado/room/12"]').click()
    await expect(page).toHaveURL(/\/prado\/room\/12$/)
  })

  test('without WebGL, the flat plan and the list are there', async ({ page }) => {
    await withoutWebGL(page)
    await page.goto('/prado#plan')
    await expect(page.locator('.flat-plan svg')).toBeVisible()
    await expect(page.locator('.plan-canvas')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Flat plan' })).toHaveCount(0)
    await page.locator('.room-list a[href="/prado/room/12"]').click()
    await expect(page).toHaveURL(/\/prado\/room\/12$/)
  })
})
