import type { Room } from './schema.ts'

export type Point = [number, number]
type Outline = Room['polygon']

const GRID = 24

/**
 * The point that stands for a room: for labels, for the route line and to measure the walk.
 * It is the centroid, or the innermost point when the centroid is outside, as in an L-shaped corridor.
 */
export function middleOf(outline: Outline): Point {
  const centre = centroid(outline)
  if (contains(outline, centre)) return centre

  const { minX, minY, maxX, maxY } = boundsOf(outline)
  let best: Point = outline[0]
  let bestDistance = -1
  for (let i = 1; i < GRID; i++) {
    for (let j = 1; j < GRID; j++) {
      const point: Point = [minX + ((maxX - minX) * i) / GRID, minY + ((maxY - minY) * j) / GRID]
      const distance = distanceToEdge(outline, point)
      if (distance > bestDistance && contains(outline, point)) {
        best = point
        bestDistance = distance
      }
    }
  }
  return best
}

export function contains(outline: Outline, [x, y]: Point): boolean {
  let inside = false
  for (const [[x1, y1], [x2, y2]] of edgesOf(outline)) {
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside
  }
  return inside
}

/** Distance from a point to the nearest wall. */
export function distanceToEdge(outline: Outline, [x, y]: Point): number {
  return Math.min(
    ...edgesOf(outline).map(([[x1, y1], [x2, y2]]) => {
      const length = (x2 - x1) ** 2 + (y2 - y1) ** 2
      const along = length === 0 ? 0 : Math.min(1, Math.max(0, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / length))
      return Math.hypot(x - x1 - along * (x2 - x1), y - y1 - along * (y2 - y1))
    }),
  )
}

export function boundsOf(points: Outline) {
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) }
}

function edgesOf(outline: Outline): [Point, Point][] {
  return outline.map((point, index) => [point, outline[(index + 1) % outline.length]])
}

function centroid(outline: Outline): Point {
  let area = 0
  let x = 0
  let y = 0
  for (const [[x1, y1], [x2, y2]] of edgesOf(outline)) {
    const cross = x1 * y2 - x2 * y1
    area += cross
    x += (x1 + x2) * cross
    y += (y1 + y2) * cross
  }
  return area === 0 ? outline[0] : [x / (3 * area), y / (3 * area)]
}
