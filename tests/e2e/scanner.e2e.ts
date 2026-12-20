import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { openWelcome } from './helpers.ts'

// ST-09 (FR-09, AC-09.2, AC-09.4 and AC-09.5): the scanner inside the guide, with a simulated camera.
// The codes are pictures made with segno: the room 12 of the guide, and the same path on another site.
const picture = (name: string) => `data:image/png;base64,${readFileSync(`tests/e2e/fixtures/${name}.png`).toString('base64')}`

/** The camera films a QR code on white paper. It writes down what the guide asked for in `window.cameraAsked`. */
async function cameraSees(page: Page, code: string) {
  await page.addInitScript((src) => {
    const asked: MediaStreamConstraints[] = []
    ;(window as unknown as { cameraAsked: MediaStreamConstraints[] }).cameraAsked = asked
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        async getUserMedia(constraints: MediaStreamConstraints) {
          asked.push(constraints)
          const image = new Image()
          image.src = src
          await image.decode()
          const canvas = document.createElement('canvas')
          canvas.width = 640
          canvas.height = 480
          const context = canvas.getContext('2d')!
          // A stream of a canvas has a new frame only when the canvas is painted again.
          const paint = () => {
            context.fillStyle = '#fff'
            context.fillRect(0, 0, canvas.width, canvas.height)
            const side = 360
            context.drawImage(image, (canvas.width - side) / 2, (canvas.height - side) / 2, side, side)
          }
          paint()
          setInterval(paint, 100)
          return canvas.captureStream(10)
        },
      },
    })
  }, picture(code))
}

/** The visitor says no to the camera. */
async function cameraDenied(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')) },
    })
  })
}

async function openScanner(page: Page) {
  await openWelcome(page)
  await page.getByRole('button', { name: 'Scan a QR code' }).click()
  return page.getByRole('dialog', { name: 'Scan a QR code' })
}

test.describe('scanner inside the guide', () => {
  test('reads the code of a room with the rear camera, opens the room and makes it the current room', async ({ page }) => {
    await cameraSees(page, 'qr-room-12')
    await openScanner(page)
    await expect(page).toHaveURL(/\/prado\/room\/12$/, { timeout: 15_000 })
    await expect(page.getByRole('dialog', { name: 'Scan a QR code' })).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Velázquez and the Court')
    const asked = await page.evaluate(() => (window as unknown as { cameraAsked: MediaStreamConstraints[] }).cameraAsked)
    expect(asked[0]).toMatchObject({ video: { facingMode: { ideal: 'environment' } }, audio: false })
    await expect(page.locator('.room-guide').getByRole('status')).toHaveText(/You are here/)
  })

  test('does not open the code of another site, and says where it leads', async ({ page }) => {
    await cameraSees(page, 'qr-other-site')
    const scanner = await openScanner(page)
    await expect(scanner.getByRole('status')).toHaveText('This code leads to example.com, outside the guide. It does not open here.', {
      timeout: 15_000,
    })
    await expect(page).toHaveURL(/\/prado$/)
  })

  test('without permission for the camera, the number of the room opens it and makes it the current room', async ({ page }) => {
    await cameraDenied(page)
    const scanner = await openScanner(page)
    await expect(scanner).toContainText('The guide has no permission to use the camera.')
    await scanner.getByLabel('Number of the room').fill('12')
    // While the museum still loads, the guide asks to try again, as a visitor would.
    await expect(async () => {
      await scanner.getByRole('button', { name: 'Open' }).click()
      await expect(page).toHaveURL(/\/prado\/room\/12$/, { timeout: 1_000 })
    }).toPass()
    await expect(page.locator('.room-guide').getByRole('status')).toHaveText(/You are here/)
  })
})
