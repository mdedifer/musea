import { PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { frameView } from '../src/plan/camera.ts'

describe('camera of the plan', () => {
  const direction = new Vector3().setFromSphericalCoords(1, 0.63, 0.4)

  it.each([
    ['a tall screen', 390 / 470, 200, 150],
    ['a wide screen', 2, 200, 150],
    ['a small museum', 390 / 470, 20, 8],
  ])('shows the whole plan, and not from too far, on %s', (_, aspect, width, depth) => {
    const floor = [[0, 0], [width, 0], [width, -depth], [0, -depth]].map(([x, z]) => new Vector3(x, 0, z))
    const { position, target } = frameView(floor, direction, 35, aspect)
    const camera = new PerspectiveCamera(35, aspect, 0.1, 5000)
    camera.position.copy(position)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    const seen = floor.map((point) => point.clone().project(camera))
    const furthest = Math.max(...seen.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]))
    expect(furthest).toBeCloseTo(1)
    // In the middle: the free space is the same on both sides.
    for (const axis of ['x', 'y'] as const) {
      const values = seen.map((place) => place[axis])
      expect(Math.max(...values) + Math.min(...values)).toBeCloseTo(0)
    }
  })
})
