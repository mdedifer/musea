import type { CSSProperties } from 'react'
import type { Theme } from './theme.ts'

const properties: Record<keyof Theme, string> = {
  wall: '--wall',
  wallDeep: '--wall-deep',
  wallLit: '--wall-lit',
  wallEdge: '--wall-edge',
  ink: '--ink',
  inkSoft: '--ink-soft',
}

/** A theme as CSS properties, for everything inside the element. */
export function themeStyle(theme: Theme): CSSProperties {
  return Object.fromEntries(
    Object.entries(properties).map(([tone, property]) => [property, theme[tone as keyof Theme]]),
  ) as CSSProperties
}
