import { middleOf } from '../catalog/geometry.ts'
import type { Connection, Museum } from '../catalog/schema.ts'

// Planning assumptions, not measurements: a slow indoor walk and the extra time to change floor.
const METRES_PER_MINUTE = 50
const FLOOR_CHANGE_MINUTES = { door: 0, stairs: 1, lift: 2 } as const

export interface Leg {
  minutes: number
  /** Rooms in walking order, with the start and the end. */
  path: string[]
}

type Edge = { to: string; minutes: number; kind: Connection['kind'] }

/** Walking times between rooms, along the connections of the museum. */
export class WalkingGraph {
  private readonly edges = new Map<string, Edge[]>()
  private readonly cache = new Map<string, Map<string, Leg>>()

  constructor(museum: Pick<Museum, 'rooms' | 'connections'>) {
    const middles = new Map(museum.rooms.map((room) => [room.id, middleOf(room.polygon)]))
    for (const room of museum.rooms) this.edges.set(room.id, [])
    for (const { from, to, kind } of museum.connections) {
      const a = middles.get(from)
      const b = middles.get(to)
      if (!a || !b) continue
      const minutes = Math.hypot(a[0] - b[0], a[1] - b[1]) / METRES_PER_MINUTE + FLOOR_CHANGE_MINUTES[kind]
      this.edges.get(from)!.push({ to, minutes, kind })
      this.edges.get(to)!.push({ to: from, minutes, kind })
    }
  }

  neighbours(roomId: string): { roomId: string; kind: Connection['kind'] }[] {
    return (this.edges.get(roomId) ?? []).map(({ to, kind }) => ({ roomId: to, kind }))
  }

  /** The fastest way between two rooms, or undefined when they are not connected. */
  leg(from: string, to: string): Leg | undefined {
    return this.legsFrom(from).get(to)
  }

  // Dijkstra. A museum has a few hundred rooms at most, so a sorted array is enough.
  private legsFrom(start: string): Map<string, Leg> {
    const cached = this.cache.get(start)
    if (cached) return cached
    const settled = new Map<string, Leg>()
    const queue: { roomId: string; leg: Leg }[] = this.edges.has(start)
      ? [{ roomId: start, leg: { minutes: 0, path: [start] } }]
      : []
    while (queue.length > 0) {
      queue.sort((a, b) => a.leg.minutes - b.leg.minutes)
      const { roomId, leg } = queue.shift()!
      if (settled.has(roomId)) continue
      settled.set(roomId, leg)
      for (const edge of this.edges.get(roomId)!) {
        if (settled.has(edge.to)) continue
        queue.push({
          roomId: edge.to,
          leg: { minutes: leg.minutes + edge.minutes, path: [...leg.path, edge.to] },
        })
      }
    }
    this.cache.set(start, settled)
    return settled
  }
}
