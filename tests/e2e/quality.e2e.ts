import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { exported } from './helpers.ts'

// QT-01 (NFR-01), QT-02 in part (NFR-02, AC-N02.2), QT-03 (NFR-03) and QT-07 (NFR-07).
const prado = exported('prado')

const screens = [
  ['welcome', '/prado'],
  ['plan', '/prado#plan'],
  ['room', '/prado/room/12'],
  ['artwork', '/prado/work/P001174'],
] as const

test.describe('four main screens', () => {
  for (const [name, path] of screens) {
    test(`${name}: no sideways scroll at 360 px, and nothing to install or sign in`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.waitForLoadState('networkidle')
      const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }))
      expect(client).toBe(360)
      expect(scroll).toBeLessThanOrEqual(client)
      await expect(page.locator('body')).not.toContainText(/sign in|log in|install/i)
    })

    test(`${name}: no critical or serious problem in the automated accessibility check`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.waitForLoadState('networkidle')
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      const blocking = violations
        .filter(({ impact }) => impact === 'critical' || impact === 'serious')
        .map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(({ target }) => target.join(' ')) }))
      expect(blocking).toEqual([])
    })
  }

  test('the keyboard goes from the welcome to an artwork through the list', async ({ page }) => {
    await page.goto('/prado')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const focusedHref = () => page.evaluate(() => document.activeElement?.getAttribute('href'))
    for (let tab = 0; (await focusedHref()) !== '/prado/room/12'; tab++) {
      expect(tab, 'Tab reaches room 12 in the list').toBeLessThan(400)
      await page.keyboard.press('Tab')
    }
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/prado\/room\/12$/)
    for (let tab = 0; (await focusedHref()) !== '/prado/work/P001174'; tab++) {
      expect(tab, 'Tab reaches Las Meninas').toBeLessThan(200)
      await page.keyboard.press('Tab')
    }
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1, name: 'Las Meninas' })).toBeVisible()
  })
})

test('the text of the welcome does not wait for the code of the 3D plan', async ({ page }) => {
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  let asked = false
  await page.route('**/assets/react-three-fiber*.js', async (route) => {
    asked = true
    await held
    await route.continue()
  })
  await page.goto('/prado')
  await expect(page.getByRole('heading', { level: 1, name: 'Museo del Prado' })).toBeVisible()
  await expect(page.locator('.welcome-actions').getByRole('button', { name: 'Start a guided tour' })).toBeEnabled()
  await expect.poll(() => asked).toBe(true)
  await expect(page.locator('.plan-canvas')).toHaveCount(0)
  release()
  await expect(page.locator('.plan-canvas canvas')).toBeVisible({ timeout: 20_000 })
})

test('the welcome and its three ways in do not wait for the museum file, and the scanner stays open when it comes', async ({ page }) => {
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/museums/prado/museum.json', async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/prado')
  await expect(page.getByRole('heading', { level: 1, name: 'Museo del Prado' })).toBeVisible()
  await expect(page.getByText('Audio guide by Musea')).toBeVisible()
  await expect(page.getByText('Opening the museum')).toHaveCount(0)
  const actions = page.locator('.welcome-actions')
  await expect(actions.getByRole('button', { name: 'Start a guided tour' })).toBeVisible()
  await expect(actions.getByRole('link', { name: 'See the plan' })).toBeVisible()
  await actions.getByRole('button', { name: 'Scan a QR code' }).click()
  const scanner = page.getByRole('dialog', { name: 'Scan a QR code' })
  await expect(scanner).toBeVisible()

  release()
  await expect(page.locator('.cover img')).toBeAttached()
  await expect(scanner).toBeVisible()
  await scanner.getByLabel('Number of the room').fill('12')
  await scanner.getByRole('button', { name: 'Open' }).click()
  await expect(page).toHaveURL(/\/prado\/room\/12$/)
})

test.describe('every artwork of the catalogue', () => {
  for (const artwork of prado.artworks) {
    test(`${artwork.id}: image, credit, licence and sources`, async ({ page }) => {
      await page.goto(`/prado/work/${artwork.id}`)
      await expect(page.getByRole('heading', { level: 1, name: artwork.title })).toBeVisible()
      const picture = page.locator('.artwork-picture img')
      await expect(picture).toHaveAttribute('alt', /\S/)
      await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth)).toBeGreaterThan(0)

      const image = page.getByRole('heading', { name: 'Image' }).locator('..')
      await expect(image).toContainText(artwork.image.credit)
      await expect(image).toContainText(artwork.image.license)
      await expect(image.getByRole('link', { name: 'Original file' })).toHaveAttribute('href', /^https:\/\//)
      const sources = page.getByRole('heading', { name: 'Sources' }).locator('..').getByRole('link')
      expect(await sources.count()).toBeGreaterThan(0)
      for (const href of await sources.evaluateAll((links) => links.map((link) => link.getAttribute('href')))) {
        expect(href).toMatch(/^https:\/\//)
      }
      await expect(page.locator('.museum-foot')).not.toContainText(/student project|affiliated/i)
    })
  }
})

test('every image and recording of the catalogue is served', async ({ request }) => {
  const files = [
    ...prado.artworks.flatMap(({ image }) => [`images/${image.file}`, `images/small/${image.file}`]),
    ...prado.audio.map(({ file }) => `audio/${file}`),
  ]
  // The full run keeps the server busy, so this test has more time and asks in groups.
  test.setTimeout(120_000)
  const broken: string[] = []
  for (let start = 0; start < files.length; start += 20) {
    await Promise.all(
      files.slice(start, start + 20).map(async (file) => {
        const response = await request.get(`/museums/prado/${file}`)
        const type = response.headers()['content-type'] ?? ''
        if (!response.ok() || !/^(image|audio)\//.test(type)) broken.push(`${file}: ${response.status()} ${type}`)
      }),
    )
  }
  expect(broken).toEqual([])
  expect(files.length).toBe(prado.artworks.length * 2 + prado.audio.length)
})
