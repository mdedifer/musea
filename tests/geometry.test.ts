import { describe, expect, it } from 'vitest'
import { contains, distanceToEdge, middleOf, type Point } from '../src/catalog/geometry.ts'

describe('room geometry', () => {
  it('uses the centroid when it is inside the room', () => {
    const [x, y] = middleOf([[0, 0], [10, 0], [10, 8], [0, 8]])
    expect([x, y]).toEqual([5, 4])
  })

  it.each<[string, Point[]]>([
    ['L', [[0, 0], [40, 0], [40, 4], [4, 4], [4, 30], [0, 30]]],
    ['C', [[0, 0], [40, 0], [40, 4], [4, 4], [4, 26], [40, 26], [40, 30], [0, 30]]],
  ])('stays inside a corridor with the shape of a %s', (_, outline) => {
    const middle = middleOf(outline)
    expect(contains(outline, middle)).toBe(true)
    expect(distanceToEdge(outline, middle)).toBeGreaterThan(1)
  })

  it('knows what is inside', () => {
    const square: Point[] = [[0, 0], [2, 0], [2, 2], [0, 2]]
    expect(contains(square, [1, 1])).toBe(true)
    expect(contains(square, [3, 1])).toBe(false)
  })
})
