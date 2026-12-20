import { describe, expect, it } from 'vitest'
import { distanceToEdge, type Point } from '../src/catalog/geometry.ts'
import type { Artwork } from '../src/catalog/schema.ts'
import { hang, sizeOf, type Hung } from '../src/room/hang.ts'

const work = (id: string, dimensions: string, width = 100, height = 100) =>
  ({ id, dimensions, image: { width, height } }) as Artwork
const hall: Point[] = [[0, 0], [12, 0], [12, 8], [0, 8]]

const ends = ({ at: [x, y], facing: [fx, fy], width }: Hung): [Point, Point] => [
  [x - (fy * width) / 2, y + (fx * width) / 2],
  [x + (fy * width) / 2, y - (fx * width) / 2],
]

describe('artworks on the walls', () => {
  it('have their real size, with the proportion of the photo', () => {
    expect(sizeOf(work('a', '318 × 276 cm', 870, 1000))).toEqual({ height: 3.18, width: expect.closeTo(2.767, 2) })
    expect(sizeOf(work('a', '', 300, 200))).toEqual({ height: 1, width: 1.5 })
  })

  it.each([hall, hall.toReversed()])('hang on a wall, look inside and do not touch', (...outline) => {
    const artworks = Array.from({ length: 15 }, (_, i) => work(`${i}`, `${80 + i * 12} × 100 cm`))
    const hung = hang(outline, artworks)
    expect(hung.map(({ artwork }) => artwork.id)).toEqual(artworks.map(({ id }) => id))
    for (const one of hung) {
      expect(distanceToEdge(outline, one.at)).toBeCloseTo(0)
      const [x, y] = [one.at[0] + one.facing[0], one.at[1] + one.facing[1]]
      expect(x > 0 && x < 12 && y > 0 && y < 8).toBe(true)
      for (const other of hung) {
        if (other === one || other.facing.join() !== one.facing.join()) continue
        const distance = Math.hypot(other.at[0] - one.at[0], other.at[1] - one.at[1])
        expect(distance).toBeGreaterThan((one.width + other.width) / 2)
      }
      for (const [endX, endY] of ends(one)) expect(endX > -0.01 && endX < 12.01 && endY > -0.01 && endY < 8.01).toBe(true)
    }
  })

  it('keep their scale when the room is too small for them', () => {
    const [large, small] = hang([[0, 0], [3, 0], [3, 3], [0, 3]], [work('a', '600 × 600 cm'), work('b', '300 × 300 cm')])
    expect(large.width).toBeLessThan(3)
    expect(large.width / small.width).toBeCloseTo(2)
  })

  it('stay over the floor', () => {
    for (const { middle, height } of hang(hall, [work('a', '400 × 400 cm'), work('b', '20 × 20 cm')])) {
      expect(middle - height / 2).toBeGreaterThan(0.4)
    }
  })
})
