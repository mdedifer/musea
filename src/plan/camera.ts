import { MathUtils, Vector3 } from 'three'

/**
 * Where a camera must be to see every point as large as possible, in the middle of the screen.
 * The direction goes from the target, on the floor, to the camera.
 */
export function frameView(
  points: Vector3[],
  direction: Vector3,
  fieldOfView: number,
  aspect: number,
): { position: Vector3; target: Vector3 } {
  const right = new Vector3(0, 1, 0).cross(direction).normalize()
  const up = direction.clone().cross(right)
  const away = new Vector3(-direction.x, 0, -direction.z).normalize()
  const tangent = Math.tan(MathUtils.degToRad(fieldOfView / 2))
  const target = points.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(points.length).setY(0)

  const distanceFrom = () =>
    Math.max(
      ...points.map((point) => {
        const offset = point.clone().sub(target)
        const reach = Math.max(Math.abs(offset.dot(right)) / (tangent * aspect), Math.abs(offset.dot(up)) / tangent)
        return offset.dot(direction) + reach
      }),
    )

  // Perspective makes the near side larger, so the middle of the plan is not the middle of the screen.
  for (let step = 0; step < 8; step++) {
    const distance = distanceFrom()
    const seen = points.map((point) => {
      const offset = point.clone().sub(target)
      const depth = distance - offset.dot(direction)
      return [offset.dot(right) / depth, offset.dot(up) / depth]
    })
    const middle = (axis: 0 | 1) => {
      const values = seen.map((place) => place[axis])
      return (Math.min(...values) + Math.max(...values)) / 2
    }
    target.addScaledVector(right, middle(0) * distance).addScaledVector(away, (middle(1) * distance) / away.dot(up))
  }
  return { target, position: direction.clone().multiplyScalar(distanceFrom()).add(target) }
}
