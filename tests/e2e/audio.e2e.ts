import { expect, test } from '@playwright/test'
import { playingClips, watchAudio, withFakeVoice, withoutVoice } from './helpers.ts'

// ST-06 (FR-06).
test.describe('recorded audio', () => {
  for (const [screen, path, area] of [
    ['a room', '/prado/room/12', '.room-guide'],
    ['an artwork', '/prado/work/P001174', '.story'],
  ] as const) {
    test(`plays, pauses, continues and stops on ${screen}`, async ({ page }) => {
      await watchAudio(page)
      await page.goto(path)
      const player = page.locator(area).locator('.listen')
      await player.getByRole('button', { name: /Listen/ }).click()
      await expect(player.getByRole('button', { name: 'Pause' })).toBeVisible()
      await expect.poll(() => playingClips(page)).toHaveLength(1)

      await player.getByRole('button', { name: 'Pause' }).click()
      await expect(player.getByRole('button', { name: 'Continue' })).toBeVisible()
      await expect.poll(() => playingClips(page)).toHaveLength(0)

      await player.getByRole('button', { name: 'Continue' }).click()
      await expect.poll(() => playingClips(page)).toHaveLength(1)

      await player.getByRole('button', { name: 'Stop' }).click()
      await expect(player.getByRole('button', { name: /Listen/ })).toBeVisible()
      await expect.poll(() => playingClips(page)).toHaveLength(0)
    })
  }

  test('stops when the visitor leaves the screen', async ({ page }) => {
    await watchAudio(page)
    await page.goto('/prado/room/12')
    await page.locator('.room-guide').getByRole('button', { name: /Listen/ }).click()
    await expect.poll(() => playingClips(page)).toHaveLength(1)
    await page.locator('a.hung').first().click()
    await expect(page).toHaveURL(/\/prado\/work\//)
    await expect.poll(() => playingClips(page)).toHaveLength(0)
  })
})

test.describe('voice of the browser', () => {
  test('reads the text when the recording does not load', async ({ page }) => {
    await withFakeVoice(page)
    await page.route('**/museums/prado/audio/**', (route) => route.abort())
    await page.goto('/prado/room/12')
    await page.locator('.room-guide').getByRole('button', { name: /Listen/ }).click()
    await expect.poll(() => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)).toContainEqual(
      expect.stringContaining('Velázquez and the Court'),
    )
  })

  test('reads a text without a recording', async ({ page }) => {
    await withFakeVoice(page)
    await page.goto('/demo/room/1')
    await page.locator('.room-guide').getByRole('button', { name: 'Listen' }).click()
    await expect(page.locator('.room-guide').getByRole('button', { name: 'Pause' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)).toContainEqual(
      expect.stringContaining('Demo room 1'),
    )
  })

  test('without recording and without voice, there is no button and the text is whole', async ({ page }) => {
    await withoutVoice(page)
    await page.goto('/demo/room/1')
    await expect(page.locator('.room-guide .lead')).toHaveText('A fictional room.')
    await expect(page.locator('.room-guide .listen')).toHaveCount(0)
  })
})
