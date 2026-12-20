import type { CSSProperties } from 'react'
import { themeFrom, type Theme } from './theme.ts'

const properties: Record<keyof Theme, string> = {
  wall: '--wall',
  wallDeep: '--wall-deep',
  wallLit: '--wall-lit',
  wallEdge: '--wall-edge',
  passage: '--passage',
  gallery: '--gallery',
  ink: '--ink',
  inkSoft: '--ink-soft',
  signal: '--signal',
}

/** The colours of a museum as CSS properties, for everything inside the element. */
export function themeStyle(accent: string): CSSProperties {
  const theme = themeFrom(accent)
  return Object.fromEntries(
    Object.entries(properties).map(([tone, property]) => [property, theme[tone as keyof Theme]]),
  ) as CSSProperties
}
