// The data gives the colours and the app fixes their lightness, so the text keeps its contrast
// with any museum and any collection.

/** The tones of a screen. White is for the visitor: their place, their route and their next step. */
export interface Theme {
  wall: string
  wallDeep: string
  wallLit: string
  /** Borders of controls. */
  wallEdge: string
  ink: string
  inkSoft: string
}

const INK = '#f8f6f2'
const INK_SOFT = '#cfcbc4'

/** A dark room with a trace of the colour of the museum. The artworks give the light. */
export function groundTheme(accent: string): Theme {
  const { hue } = toOklch(accent)
  const tone = (lightness: number) => toHex(lightness, 0.006, hue)
  return { wall: tone(0.19), wallDeep: tone(0.14), wallLit: tone(0.29), wallEdge: tone(0.6), ink: INK, inkSoft: INK_SOFT }
}

/** A room with its walls painted in the colour of its collection. */
export function paintedTheme(colour: string): Theme {
  const { chroma, hue } = toOklch(colour)
  const tone = (lightness: number, maxChroma: number) => toHex(lightness, Math.min(chroma * 0.6, maxChroma), hue)
  return {
    wall: tone(0.3, 0.075),
    wallDeep: tone(0.21, 0.05),
    wallLit: tone(0.39, 0.085),
    wallEdge: tone(0.66, 0.08),
    ink: INK,
    inkSoft: tone(0.88, 0.03),
  }
}

/** The rooms of a collection on the plan. */
export interface PlanTones {
  /** A room with a guide. */
  lit: string
  /** A room of the same collection without a guide. */
  dim: string
  /** The name of the collection, on the dark ground. */
  name: string
}

export function planTones(colour: string | undefined): PlanTones {
  if (!colour) return { lit: '#8d8a85', dim: '#45433f', name: INK_SOFT }
  const { lightness, chroma, hue } = toOklch(colour)
  const lit = toHex(Math.max(lightness, 0.68), chroma, hue)
  return { lit, dim: toHex(0.42, Math.min(chroma, 0.07), hue), name: lit }
}

type Rgb = [number, number, number]

export function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = toLinear(hex)
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

function toLinear(hex: string): Rgb {
  return [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }) as Rgb
}

// OKLab matrices by Björn Ottosson: https://bottosson.github.io/posts/oklab/
function toOklch(hex: string): { lightness: number; chroma: number; hue: number } {
  const [r, g, b] = toLinear(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  return { lightness, chroma: Math.hypot(a, bb), hue: Math.atan2(bb, a) }
}

/** Lowers the chroma until the colour exists in sRGB. */
function toHex(lightness: number, chroma: number, hue: number): string {
  for (let c = chroma; ; c = Math.max(0, c - 0.004)) {
    const a = c * Math.cos(hue)
    const b = c * Math.sin(hue)
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ]
    if (c > 0 && rgb.some((value) => value < 0 || value > 1)) continue
    return `#${rgb
      .map((value) => {
        const clamped = Math.min(1, Math.max(0, value))
        const encoded = clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055
        return Math.round(encoded * 255).toString(16).padStart(2, '0')
      })
      .join('')}`
  }
}
