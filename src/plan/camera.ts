import { MathUtils, Vector3 } from 'three'

/** The middle of some points on the floor, as the camera sees them: not the middle of their rectangle. */
export function centreSeenFrom(floor: Vector3[], direction: Vector3): Vector3 {
  const right = new Vector3(0, 1, 0).cross(direction).normalize()
  const back = new Vector3(direction.x, 0, direction.z).normalize()
  const middle = (axis: Vector3) => {
    const values = floor.map((point) => point.dot(axis))
    return (Math.min(...values) + Math.max(...values)) / 2
  }
  return right.clone().multiplyScalar(middle(right)).add(back.multiplyScalar(middle(back)))
}

/**
 * How far a camera must be to see every point.
 * The points count from the target, and the direction goes from the target to the camera.
 */
export function fitDistance(points: Vector3[], direction: Vector3, fieldOfView: number, aspect: number): number {
  const right = new Vector3(0, 1, 0).cross(direction).normalize()
  const up = direction.clone().cross(right)
  const tangent = Math.tan(MathUtils.degToRad(fieldOfView / 2))
  return Math.max(
    ...points.map((point) => {
      const closer = point.dot(direction)
      return closer + Math.max(Math.abs(point.dot(right)) / (tangent * aspect), Math.abs(point.dot(up)) / tangent)
    }),
  )
}
