import { expect, test } from '@playwright/test'
import { textFor } from '../../src/interest/interest.ts'
import { INTERESTS } from '../../src/catalog/schema.ts'
import { exported, watchAudio } from './helpers.ts'

// ST-05 (FR-05) and ST-13 (FR-13), with Las Meninas.
const prado = exported('prado')
const meninas = prado.artworks.find(({ id }) => id === 'P001174')!
const names = { general: 'Highlights', history: 'History', technique: 'Technique', curiosities: 'Curiosities' }

test.describe('artwork screen', () => {
  test('shows image, facts, explanation, licence and sources', async ({ page }) => {
    await page.goto('/prado/work/P001174')
    await expect(page.getByRole('heading', { level: 1, name: 'Las Meninas' })).toBeVisible()
    await expect(page.getByRole('img', { name: meninas.image.alt })).toBeVisible()
    await expect(page.locator('.label-artist')).toContainText('Diego Velázquez')
    const facts = page.locator('.label dl')
    await expect(facts).toContainText('Date1656')
    await expect(facts).toContainText('TechniqueOil on canvas')
    await expect(facts).toContainText('Size318 × 276 cm')
    await expect(page.locator('.story .prose')).toHaveText(meninas.description)

    const image = page.getByRole('heading', { name: 'Image' }).locator('..')
    await expect(image).toContainText('Diego Velázquez, via Wikimedia Commons')
    await expect(image).toContainText('Public domain')
    await expect(image.getByRole('link', { name: 'Original file' })).toHaveAttribute('href', meninas.image.sourceUrl)
    const sources = page.getByRole('heading', { name: 'Sources' }).locator('..').getByRole('link')
    await expect(sources).toHaveCount(meninas.sources.length)
  })

  test('the image opens larger and goes back', async ({ page }) => {
    await page.goto('/prado/work/P001174')
    await page.getByRole('button', { name: /Look closer/ }).click()
    const zoom = page.getByRole('dialog', { name: meninas.image.alt })
    await expect(zoom).toBeVisible()
    await zoom.getByRole('button', { name: 'Zoom in' }).click()
    await zoom.getByRole('button', { name: 'Whole image' }).click()
    await zoom.getByRole('button', { name: 'Close' }).click()
    await expect(zoom).toBeHidden()
  })

  test('shows no empty facts', async ({ page }) => {
    // The demo artwork has no technique and no size.
    await page.goto('/demo/work/DEMO-1')
    await expect(page.getByRole('heading', { level: 1, name: 'Demo artwork 1' })).toBeVisible()
    await expect(page.locator('.label dt')).toHaveText(['Date', 'Inventory'])
  })
})

test.describe('interest on an artwork', () => {
  test('each of the four interests shows its text and plays its recording', async ({ page }) => {
    await watchAudio(page)
    await page.goto('/prado/work/P001174')
    const tell = page.getByRole('group', { name: 'Tell me about' })
    for (const interest of INTERESTS) {
      await tell.getByRole('radio', { name: names[interest] }).check()
      await expect(page.locator('.story .prose')).toHaveText(textFor(meninas, interest))
      const asked = page.waitForRequest(`**/museums/prado/audio/P001174-${interest}.mp3`)
      await page.locator('.story').getByRole('button', { name: /Listen/ }).click()
      await asked
      await page.locator('.story').getByRole('button', { name: /Stop/ }).click()
    }
  })

  test('an artwork without stories shows the general text and no choice', async ({ page }) => {
    const demo = exported('demo').artworks.find(({ id }) => id === 'DEMO-2')!
    await page.goto('/demo/work/DEMO-2')
    await expect(page.getByRole('group', { name: 'Tell me about' })).toHaveCount(0)
    await expect(page.locator('.story .prose')).toHaveText(demo.description)
  })

  test('the interest of the guided tour is the first text of the artwork', async ({ page }) => {
    await page.goto('/prado?tour=interest&minutes=60')
    await page.getByRole('button', { name: /^History/ }).click()
    await expect(page).toHaveURL(/\?tour=route&minutes=60$/)
    await page.goto('/prado/work/P001174')
    await expect(page.getByRole('group', { name: 'Tell me about' }).getByRole('radio', { name: 'History' })).toBeChecked()
    await expect(page.locator('.story .prose')).toHaveText(textFor(meninas, 'history'))
  })
})
