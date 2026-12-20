import { expect, test, type Page } from '@playwright/test'
import { progressOf, startRoute } from './helpers.ts'

// ST-07 (FR-07), ST-08 (FR-08) and the network record of QT-04 and QT-05 (NFR-04, NFR-05).
const bar = (page: Page) => page.getByRole('navigation', { name: 'Your visit' })

/** Goes to the next stop with the bar and says "I am here". Returns the room of that stop. */
async function nextStop(page: Page): Promise<string> {
  await bar(page).locator('a.visit-next').click()
  await expect(page).toHaveURL(/\/prado\/room\/[^/]+$/)
  const roomId = new URL(page.url()).pathname.split('/').pop()!
  await bar(page).getByRole('button', { name: /I am here/ }).click()
  await expect(page.locator('.room-guide').getByRole('status')).toHaveText(/You are here/)
  return roomId
}

test.describe('route', () => {
  for (const minutes of [30, 60, 90] as const) {
    test(`starts for ${minutes} minutes`, async ({ page }) => {
      await startRoute(page, minutes)
      await expect(page.getByRole('heading', { name: `Your ${minutes} minutes: Highlights` })).toBeVisible()
      const { reached, total } = await progressOf(page)
      expect(reached).toBe(0)
      expect(total).toBeGreaterThan(0)
      await expect(bar(page).locator('a.visit-next')).toContainText('Next:')
    })
  }

  test('a whole route of 30 minutes, to the end, sends nothing and asks nothing of other sites', async ({ page, context, baseURL }) => {
    const requests: { url: string; method: string }[] = []
    page.on('request', (request) => requests.push({ url: request.url(), method: request.method() }))

    await startRoute(page, 30, 'Curiosities')
    const { total } = await progressOf(page)
    for (let stop = 1; stop <= total; stop++) {
      await nextStop(page)
      if (stop < total) expect(await progressOf(page)).toEqual({ reached: stop, total })
    }
    await expect(bar(page)).toContainText('Last stop reached')
    await bar(page).getByRole('button', { name: /Finish/ }).click()
    const end = page.getByRole('dialog', { name: 'Your route is complete' })
    await expect(end).toContainText('You reached every stop')
    await end.getByRole('button', { name: 'Choose another route' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'How much time do you have?' })).toBeVisible()

    const origin = new URL(baseURL!).origin
    expect(requests.filter(({ url }) => new URL(url).origin !== origin)).toEqual([])
    expect(requests.filter(({ method }) => method !== 'GET')).toEqual([])
    // Static files only: no address carries data of the visit.
    expect(requests.filter(({ url }) => new URL(url).search !== '')).toEqual([])
    expect(await context.cookies()).toEqual([])
  })

  test('a room opened with the scanner of the guide is where the visitor is, as with the camera of the phone', async ({ page }) => {
    await startRoute(page, 30)
    expect(await progressOf(page)).toEqual({ reached: 0, total: 4 })
    await page.getByRole('button', { name: 'Scan a QR code' }).click()
    const scanner = page.getByRole('dialog', { name: 'Scan a QR code' })
    await scanner.getByLabel('Number of the room').fill('56A')
    await scanner.getByRole('button', { name: 'Open' }).click()
    await expect(page).toHaveURL(/\/prado\/room\/56A$/i)
    await expect(page.locator('.room-guide').getByRole('status')).toHaveText(/You are here/)
    expect(await progressOf(page)).toEqual({ reached: 1, total: 4 })
    await expect(bar(page).locator('a.visit-next')).toHaveAttribute('href', '/prado/room/58')
  })

    test('the plan and the list show the current room, the next stop and the progress, also after a reload', async ({ page }) => {
    await startRoute(page, 60)
    const first = await nextStop(page)
    await page.goto('/prado')
    const { reached, total } = await progressOf(page)
    expect(reached).toBe(1)
    await expect(page.locator('.route > p').first()).toHaveText(`1 of ${total} stops reached.`)

    const list = page.locator('.room-list')
    await expect(list.locator(`a[href="/prado/room/${first}"]`)).toContainText('You are here')
    const next = list.locator('a', { hasText: 'Next stop' })
    await expect(next).toHaveCount(1)
    const nextId = (await next.getAttribute('href'))!.split('/').pop()
    await expect(page.locator(`.plan-room[data-label="${first}"]`)).toHaveAttribute('data-state', 'current')
    await expect(page.locator(`.plan-room[data-label="${nextId}"]`)).toHaveAttribute('data-state', 'next')

    await page.reload()
    expect(await progressOf(page)).toEqual({ reached, total })
    await expect(list.locator(`a[href="/prado/room/${first}"]`)).toContainText('You are here')
    await expect(list.locator(`a[href="/prado/room/${nextId}"]`)).toContainText('Next stop')
  })

  test('ends halfway: it asks first, then forgets the route but not the place', async ({ page }) => {
    await startRoute(page, 60)
    const first = await nextStop(page)
    const { total } = await progressOf(page)

    await bar(page).getByRole('button', { name: /End/ }).click()
    const ask = page.getByRole('dialog', { name: 'End your route' })
    await expect(ask).toContainText(`You reached 1 of ${total} stops.`)
    await ask.getByRole('button', { name: 'Keep my route' }).click()
    await expect(ask).toBeHidden()
    expect(await progressOf(page)).toEqual({ reached: 1, total })

    await bar(page).getByRole('button', { name: /End/ }).click()
    await ask.getByRole('button', { name: 'Choose another route' }).click()
    await expect(page).toHaveURL(/\/prado\?tour=time$/)
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('musea:visit:prado')!))
    expect(saved.currentRoomId).toBe(first)
    expect(saved.plan).toBeFalsy()
    // The next route starts from the room where the visitor is.
    await page.getByRole('button', { name: '60 min' }).click()
    await page.getByRole('button', { name: /^Highlights/ }).click()
    await expect(page.locator('.start-room select')).toHaveValue(first)
  })
})
