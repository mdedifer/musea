import { describe, expect, it } from 'vitest'
import { contains, distanceToEdge, meetingPoint, middleOf, type Point } from '../src/catalog/geometry.ts'

describe('room geometry', () => {
  it('uses the centroid when it is inside the room', () => {
    const [x, y] = middleOf([[0, 0], [10, 0], [10, 8], [0, 8]])
    expect([x, y]).toEqual([5, 4])
  })

  // Corridors of 4 m: the best point is 2 m from the walls.
  it.each<[string, Point[]]>([
    ['an L', [[0, 0], [40, 0], [40, 4], [4, 4], [4, 30], [0, 30]]],
    ['a C', [[0, 0], [40, 0], [40, 4], [4, 4], [4, 26], [40, 26], [40, 30], [0, 30]]],
    ['a very long L', [[0, 0], [100, 0], [100, 4], [4, 4], [4, 100], [0, 100]]],
    ['a short L with the centroid beside the wall', [[0, 0], [11, 0], [11, 4], [4, 4], [4, 11], [0, 11]]],
  ])('stays away from the walls in a corridor with the shape of %s', (_, outline) => {
    const middle = middleOf(outline)
    expect(contains(outline, middle)).toBe(true)
    expect(distanceToEdge(outline, middle)).toBeGreaterThan(1.4)
  })

  it('knows what is inside', () => {
    const square: Point[] = [[0, 0], [2, 0], [2, 2], [0, 2]]
    expect(contains(square, [1, 1])).toBe(true)
    expect(contains(square, [3, 1])).toBe(false)
  })
})

describe('where two rooms touch', () => {
  it('is the middle of the wall that they share', () => {
    const hall: Point[] = [[0, 0], [10, 0], [10, 20], [0, 20]]
    const cabinet: Point[] = [[10, 10], [16, 10], [16, 16], [10, 16]]
    const [x, y] = meetingPoint(hall, cabinet)
    expect(x).toBeCloseTo(10)
    expect(Math.abs(y - 13)).toBeLessThan(1)
  })

  it('also works when there is a thick wall between them', () => {
    const [x] = meetingPoint([[0, 0], [10, 0], [10, 10], [0, 10]], [[12, 0], [20, 0], [20, 10], [12, 10]])
    expect(x).toBeCloseTo(10)
  })
})
