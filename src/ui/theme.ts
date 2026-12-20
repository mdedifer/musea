// The museum gives one colour. The app paints its walls with it: same hue, fixed lightness,
// so the text keeps its contrast with any museum.

export interface Theme {
  wall: string
  wallDeep: string
  wallLit: string
  /** Borders of controls. */
  wallEdge: string
  /** Rooms on the plan. */
  passage: string
  gallery: string
  ink: string
  inkSoft: string
  /** The next step of the visitor. Another hue, so it stands out from the walls. */
  signal: string
}

const SIGNAL_TURN = (60 * Math.PI) / 180

export function themeFrom(accent: string): Theme {
  const { chroma, hue } = toOklch(accent)
  const tone = (lightness: number, maxChroma: number) => toHex(lightness, Math.min(chroma, maxChroma), hue)
  return {
    wall: tone(0.28, 0.1),
    wallDeep: tone(0.21, 0.075),
    wallLit: tone(0.36, 0.115),
    wallEdge: tone(0.63, 0.11),
    passage: tone(0.45, 0.115),
    gallery: tone(0.7, 0.11),
    ink: tone(0.975, 0.006),
    inkSoft: tone(0.87, 0.03),
    signal: toHex(0.86, 0.13, hue + SIGNAL_TURN),
  }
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
function toOklch(hex: string): { chroma: number; hue: number } {
  const [r, g, b] = toLinear(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { chroma: Math.hypot(a, bb), hue: Math.atan2(bb, a) }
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
