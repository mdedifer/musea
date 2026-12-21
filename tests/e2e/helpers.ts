import { readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'
import type { Museum } from '../../src/catalog/schema.ts'

/** The exported catalogue that the build serves. `npm run build` writes it. */
export function exported(museumId: string): Museum {
  return JSON.parse(readFileSync(`public/museums/${museumId}/museum.json`, 'utf8'))
}

/** The browser has no English voice, as many headless browsers and some phones. */
export async function withoutVoice(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true })
  })
}

/** A voice that only writes down what it would say, in `window.spoken`. */
export async function withFakeVoice(page: Page) {
  await page.addInitScript(() => {
    const spoken: string[] = []
    const voice = { name: 'Test voice', lang: 'en-GB', localService: true, default: true, voiceURI: 'test' }
    ;(window as unknown as { spoken: string[] }).spoken = spoken
    const synth = {
      getVoices: () => [voice],
      speak(utterance: { text: string; onend: (() => void) | null }) {
        spoken.push(utterance.text)
        // Each sentence ends a moment later, so the player stays in "playing" for a while.
        setTimeout(() => utterance.onend?.(), 2000)
      },
      cancel() {},
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
    }
    // A real utterance only takes a real voice.
    class Utterance {
      text: string
      voice: unknown = null
      lang = ''
      onend: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(text: string) {
        this.text = text
      }
    }
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true })
  })
}

/** Keeps every <audio> that the page creates, to ask later whether it still plays. */
export async function watchAudio(page: Page) {
  await page.addInitScript(() => {
    const clips: HTMLAudioElement[] = []
    ;(window as unknown as { clips: HTMLAudioElement[] }).clips = clips
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      if (!clips.includes(this as HTMLAudioElement)) clips.push(this as HTMLAudioElement)
      return play.call(this)
    }
  })
}

export async function playingClips(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (window as unknown as { clips: HTMLAudioElement[] }).clips.filter((clip) => !clip.paused).map((clip) => clip.src),
  )
}

/** The welcome of the museum, with its ways in ready. */
export async function openWelcome(page: Page, museumId = 'prado') {
  await page.goto(`/${museumId}`)
  await expect(page.locator('.welcome-actions').getByRole('button', { name: 'Start a guided tour' })).toBeEnabled()
  // The actions come with the index; the cover says that the museum itself has arrived.
  await expect(page.locator('.welcome .cover img')).toBeAttached()
}

/** Answers the questions of the guided tour, up to its summary. */
export async function tourTo(page: Page, minutes: 30 | 60 | 90, interest = 'Highlights') {
  await openWelcome(page)
  await page.getByRole('button', { name: 'Start a guided tour' }).click()
  await page.getByRole('button', { name: `${minutes} min` }).click()
  await page.getByRole('button', { name: new RegExp(`^${interest}`) }).click()
  await expect(page.getByRole('heading', { level: 1, name: `${minutes} minutes: ${interest}` })).toBeVisible()
}

/** Chooses the time and the interest in the guided tour, and starts the route. */
export async function startRoute(page: Page, minutes: 30 | 60 | 90, interest = 'Highlights') {
  await tourTo(page, minutes, interest)
  await page.getByRole('button', { name: 'Start my route' }).click()
  await expect(page.getByRole('navigation', { name: 'Your visit' })).toBeVisible()
}

/** "3 of 7 stops reached", from the progress line of the bar. */
export async function progressOf(page: Page): Promise<{ reached: number; total: number }> {
  const label = await page.locator('.visit-bar .progress').getAttribute('aria-label')
  const match = label?.match(/(\d+) of (\d+) stops reached/)
  if (!match) throw new Error(`No progress in "${label}"`)
  return { reached: Number(match[1]), total: Number(match[2]) }
}

/** A device without WebGL 2, where the plan and the room have no 3D. */
export async function withoutWebGL(page: Page) {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === 'webgl2' || type === 'webgl') return null
      return (getContext as (...args: unknown[]) => unknown).call(this, type, ...rest)
    } as typeof getContext
  })
}
