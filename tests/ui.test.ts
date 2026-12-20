import { splitLead } from '../src/ui/roomText.ts'
import { describe, expect, it } from 'vitest'
import { parseDimensions } from '../src/ui/dimensions.ts'
import { licenseUrl } from '../src/ui/license.ts'
import { contrast, groundTheme, paintedTheme, planTones } from '../src/ui/theme.ts'
import { fitInside, keepOnScreen, wholeImage, zoomAt } from '../src/ui/zoom.ts'

describe('theme', () => {
  it('computes the WCAG contrast', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21)
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 1)
  })

  const colours = ['#b3261e', '#3366cc', '#ffee00', '#00ff88', '#000000', '#ffffff', '#7f00ff']

  it.each(colours)('keeps the text readable when the museum or the collection is %s', (colour) => {
    for (const theme of [groundTheme(colour), paintedTheme(colour)]) {
      for (const wall of [theme.wall, theme.wallDeep, theme.wallLit]) {
        expect(contrast(theme.ink, wall)).toBeGreaterThanOrEqual(4.5)
        expect(contrast(theme.inkSoft, wall)).toBeGreaterThanOrEqual(4.5)
      }
      expect(contrast(theme.wallEdge, theme.wall)).toBeGreaterThanOrEqual(3)
    }
  })

  it.each(colours)('shows on the plan which rooms of %s have a guide', (colour) => {
    const { lit, dim, name } = planTones(colour)
    const { wallDeep, ink } = groundTheme(colour)
    expect(contrast(name, wallDeep)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(wallDeep, lit)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(ink, dim)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(lit, dim)).toBeGreaterThanOrEqual(1.8)
  })
})

describe('zoom', () => {
  const screen = { width: 400, height: 800 }
  const fitted = fitInside({ width: 1000, height: 1000 }, screen)

  it('shows the whole image first', () => {
    expect(fitted).toEqual({ width: 400, height: 400 })
  })

  it('keeps the point under the finger still', () => {
    expect(zoomAt(wholeImage, 2, { x: 50, y: -20 })).toEqual({ scale: 2, x: -50, y: 20 })
  })

  it('does not go further than its limits', () => {
    expect(zoomAt(wholeImage, 100, { x: 0, y: 0 }).scale).toBe(6)
    expect(zoomAt(wholeImage, 0.1, { x: 0, y: 0 }).scale).toBe(1)
  })

  it('does not lose the image outside the screen', () => {
    expect(keepOnScreen({ scale: 2, x: 999, y: 999 }, fitted, screen)).toEqual({ scale: 2, x: 200, y: 0 })
    expect(keepOnScreen({ scale: 1, x: 30, y: -30 }, fitted, screen)).toEqual(wholeImage)
  })
})

describe('dimensions', () => {
  it('reads height and width', () => {
    expect(parseDimensions('220.5 × 182 cm')).toEqual({ height: 220.5, width: 182 })
    expect(parseDimensions('20 cm x 30 cm')).toEqual({ height: 20, width: 30 })
  })

  it('gives nothing for other formats', () => {
    expect(parseDimensions('')).toBeUndefined()
    expect(parseDimensions('205.5 × 384.9 × 12 cm')).toBeUndefined()
  })
})

describe('license', () => {
  it('links to the text of a Creative Commons license', () => {
    expect(licenseUrl('CC BY-SA 2.0')).toBe('https://creativecommons.org/licenses/by-sa/2.0/')
    expect(licenseUrl('CC BY 2.0')).toBe('https://creativecommons.org/licenses/by/2.0/')
    expect(licenseUrl('CC0')).toBe('https://creativecommons.org/publicdomain/zero/1.0/')
  })

  it('has no link for other texts', () => {
    expect(licenseUrl('Public domain')).toBeUndefined()
  })
})

describe('first sentence of a room', () => {
  it('goes first, and the rest is for who wants more', () => {
    expect(splitLead('Goya lived here. He painted at night.\nThen he left.')).toEqual({
      lead: 'Goya lived here.',
      rest: 'He painted at night.\nThen he left.',
    })
    expect(splitLead('')).toEqual({ lead: '', rest: '' })
  })
})
