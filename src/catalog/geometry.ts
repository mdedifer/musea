import type { Room } from './schema.ts'

export type Point = [number, number]
type Outline = Room['polygon']

/**
 * The point that stands for a room: for labels, for the route line and to measure the walk.
 * It is the centroid, or the innermost point when the centroid is outside or too close to a wall,
 * as in an L-shaped corridor.
 */
export function middleOf(outline: Outline): Point {
  const centre = centroid(outline)
  const innermost = innermostPoint(outline)
  return space(outline, centre) >= space(outline, innermost) / 2 ? centre : innermost
}

/**
 * The point furthest from the walls. It divides the area in squares and only looks again inside
 * the ones that can still hold a better point, as Mapbox polylabel does.
 */
function innermostPoint(outline: Outline): Point {
  const { minX, minY, maxX, maxY } = boundsOf(outline)
  const squareAt = (x: number, y: number, half: number) => {
    const room = space(outline, [x, y])
    return { x, y, half, room, best: room + half * Math.SQRT2 }
  }
  const half = Math.max(maxX - minX, maxY - minY) / 2
  let winner = squareAt((minX + maxX) / 2, (minY + maxY) / 2, half)
  const precision = half / 100
  const pending = [winner]
  while (pending.length > 0) {
    const square = pending.pop()!
    if (square.room > winner.room) winner = square
    if (square.best - winner.room <= precision) continue
    const quarter = square.half / 2
    const parts = [-quarter, quarter].flatMap((dx) =>
      [-quarter, quarter].map((dy) => squareAt(square.x + dx, square.y + dy, quarter)),
    )
    // The most promising square goes last, so it is the next one.
    pending.push(...parts.sort((a, b) => a.room - b.room))
  }
  return [winner.x, winner.y]
}

/** Distance to the nearest wall, negative outside the room. */
function space(outline: Outline, point: Point): number {
  return distanceToEdge(outline, point) * (contains(outline, point) ? 1 : -1)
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

/** The outline moved inwards, for the inner side of a wall. */
export function insetOutline(outline: Outline, distance: number): Point[] {
  const corners = outline.filter(([x, y], index) => {
    const [nextX, nextY] = outline[(index + 1) % outline.length]
    return x !== nextX || y !== nextY
  })
  const area = edgesOf(corners).reduce((sum, [[x1, y1], [x2, y2]]) => sum + x1 * y2 - x2 * y1, 0)
  const side = Math.sign(area) * distance
  return corners.map(([x, y], index) => {
    const [beforeX, beforeY] = corners.at(index - 1)!
    const [afterX, afterY] = corners[(index + 1) % corners.length]
    const inLength = Math.hypot(x - beforeX, y - beforeY)
    const outLength = Math.hypot(afterX - x, afterY - y)
    const [inX, inY] = [(x - beforeX) / inLength, (y - beforeY) / inLength]
    const [outX, outY] = [(afterX - x) / outLength, (afterY - y) / outLength]
    // Along the line that halves the corner. A very sharp corner would go too far.
    const stretch = 1 / Math.max(0.4, 1 + inX * outX + inY * outY)
    return [x - side * (inY + outY) * stretch, y + side * (inX + outX) * stretch]
  })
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

/** Where two rooms touch: the middle of the wall that they share. The data does not say where the door is. */
export function meetingPoint(a: Point[], b: Point[]): Point {
  const along = a.flatMap(([x1, y1], index) => {
    const [x2, y2] = a[(index + 1) % a.length]
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1)))
    return Array.from({ length: steps }, (_, step): Point => [x1 + ((x2 - x1) * step) / steps, y1 + ((y2 - y1) * step) / steps])
  })
  const distances = along.map((point) => distanceToEdge(b, point))
  const closest = Math.min(...distances)
  const shared = along.filter((_, index) => distances[index] <= closest + 0.5)
  const middle = [0, 1].map((axis) => shared.reduce((sum, point) => sum + point[axis], 0) / shared.length)
  const fromMiddle = ([x, y]: Point) => Math.hypot(x - middle[0], y - middle[1])
  return shared.reduce((best, point) => (fromMiddle(point) < fromMiddle(best) ? point : best))
}
